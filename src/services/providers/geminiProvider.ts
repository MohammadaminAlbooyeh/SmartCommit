import { AiProvider, AiProviderOptions, apiError, fetchWithTimeout } from '../aiProvider';

// Alias for Google's newest Flash model, so the default never points at a retired model.
const DEFAULT_MODEL = 'gemini-flash-latest';

export class GeminiProvider implements AiProvider {
  constructor(private options: AiProviderOptions) {}

  async generateCommitMessage(prompt: string): Promise<string> {
    const model = this.options.model || DEFAULT_MODEL;
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

    const response = await fetchWithTimeout('Gemini', url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': this.options.apiKey },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
      }),
    });

    if (!response.ok) {
      throw await apiError('Gemini', response);
    }

    const data = (await response.json()) as {
      candidates?: { content: { parts: { text: string }[] } }[];
    };

    return data.candidates?.[0]?.content?.parts?.map((p) => p.text).join('').trim() ?? '';
  }
}
