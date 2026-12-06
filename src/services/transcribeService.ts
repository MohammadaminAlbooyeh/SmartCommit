import * as vscode from 'vscode';
import { getConfig, getStoredApiKey } from './configService';
import { apiError, fetchWithTimeout } from './aiProvider';

const GEMINI_MODEL = 'gemini-flash-latest';

const TRANSCRIBE_PROMPT =
  'Transcribe this audio exactly as spoken. Detect the language automatically and write it in that language’s ' +
  'own native script (for example Persian/Farsi in Persian script, Italian in Latin script). Do not translate, ' +
  'summarize or answer it. Output only the transcript, with no quotes or commentary. ' +
  'If there is no speech, output nothing.';

/** Strips codec parameters: 'audio/webm;codecs=opus' becomes 'audio/webm'. */
function baseMime(mime: string): string {
  return (mime.split(';')[0] || 'audio/webm').trim();
}

/**
 * Turns a voice recording into text in the language that was spoken.
 * Uses Gemini (free tier) when its key is saved, otherwise OpenAI.
 */
export async function transcribe(context: vscode.ExtensionContext, base64Audio: string, mime: string): Promise<string> {
  const type = baseMime(mime);
  const geminiKey = await getStoredApiKey(context, 'gemini');
  if (geminiKey) {
    return transcribeWithGemini(geminiKey, base64Audio, type);
  }
  const openAiKey = await getStoredApiKey(context, 'openai');
  if (openAiKey) {
    return transcribeWithOpenAi(openAiKey, base64Audio, type);
  }
  throw new Error('Voice needs a Gemini or OpenAI API key. Open Settings (⚙), pick Gemini (free tier) and save a key.');
}

async function transcribeWithGemini(apiKey: string, base64Audio: string, mime: string): Promise<string> {
  const config = getConfig();
  const model = config.provider === 'gemini' && config.model ? config.model : GEMINI_MODEL;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  const response = await fetchWithTimeout('Gemini', url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify({
      contents: [{ parts: [{ text: TRANSCRIBE_PROMPT }, { inline_data: { mime_type: mime, data: base64Audio } }] }],
    }),
  });
  if (!response.ok) {
    throw await apiError('Gemini', response);
  }
  const data = (await response.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
  return (data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '').trim();
}

async function transcribeWithOpenAi(apiKey: string, base64Audio: string, mime: string): Promise<string> {
  const ext = mime.includes('mp4') ? 'mp4' : mime.includes('ogg') ? 'ogg' : 'webm';
  const form = new FormData();
  form.append('model', 'gpt-4o-mini-transcribe');
  form.append('file', new Blob([Buffer.from(base64Audio, 'base64')], { type: mime }), `voice.${ext}`);
  const response = await fetchWithTimeout('OpenAI', 'https://api.openai.com/v1/audio/transcriptions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}` },
    body: form,
  });
  if (!response.ok) {
    throw await apiError('OpenAI', response);
  }
  return (((await response.json()) as { text?: string }).text ?? '').trim();
}
