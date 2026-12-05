import { AiProvider, AiProviderOptions, apiError, fetchWithTimeout } from '../aiProvider';

const DEFAULT_MODEL = 'claude-sonnet-5-5';
const API_URL = 'https://api.anthropic.com/v1/messages';
const API_VERSION = '2023-06-01';

export class AnthropicProvider implements AiProvider {
  constructor(private options: AiProviderOptions) {}

  async generateCommitMessage(prompt: string): Promise<string> {
    const response = await fetchWithTimeout('Anthropic', API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': this.options.apiKey,
        'anthropic-version': API_VERSION,
      },
      body: JSON.stringify({
        model: this.options.model || DEFAULT_MODEL,
        max_tokens: 300,
        messages: [{ role: 'user', content: prompt }],
      }),
    });

    if (!response.ok) {
      throw await apiError('Anthropic', response);
    }

    const data = (await response.json()) as {
      content: { type: string; text: string }[];
    };

    return (data.content ?? [])
      .filter((block) => block.type === 'text')
      .map((block) => block.text)
      .join('')
      .trim();
  }
}
