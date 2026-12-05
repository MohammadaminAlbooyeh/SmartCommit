import { AiProvider, AiProviderOptions } from '../aiProvider';

const DEFAULT_MODEL = 'gemini-1.5-flash';

export class GeminiProvider implements AiProvider {
  constructor(private options: AiProviderOptions) {}

  async generateCommitMessage(prompt: string): Promise<string> {
    const model = this.options.model || DEFAULT_MODEL;
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': this.options.apiKey },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
      }),
    });

    if (!response.ok) {
      throw new Error(`Gemini API error: ${response.status} ${response.statusText}`);
    }

    const data = (await response.json()) as {
      candidates?: { content: { parts: { text: string }[] } }[];
    };

    return data.candidates?.[0]?.content?.parts?.map((p) => p.text).join('').trim() ?? '';
  }
}
