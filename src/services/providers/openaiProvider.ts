import { AiProvider, AiProviderOptions } from '../aiProvider';

const DEFAULT_MODEL = 'gpt-4o-mini';
const API_URL = 'https://api.openai.com/v1/chat/completions';

export class OpenAiProvider implements AiProvider {
  constructor(private options: AiProviderOptions) {}

  async generateCommitMessage(prompt: string): Promise<string> {
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.options.apiKey}`,
      },
      body: JSON.stringify({
        model: this.options.model || DEFAULT_MODEL,
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.3,
      }),
    });

    if (!response.ok) {
      throw new Error(`OpenAI API error: ${response.status} ${response.statusText}`);
    }

    const data = (await response.json()) as {
      choices?: { message: { content: string } }[];
    };

    return data.choices?.[0]?.message?.content?.trim() ?? '';
  }
}
