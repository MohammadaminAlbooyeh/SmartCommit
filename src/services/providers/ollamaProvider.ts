import { AiProvider, apiError, fetchWithTimeout } from '../aiProvider';

const DEFAULT_MODEL = 'llama3.1';

export interface OllamaProviderOptions {
  baseUrl: string;
  model?: string;
}

export class OllamaProvider implements AiProvider {
  constructor(private options: OllamaProviderOptions) {}

  async generateCommitMessage(prompt: string): Promise<string> {
    const url = `${this.options.baseUrl.replace(/\/+$/, '')}/api/generate`;
    let response: Response;
    try {
      response = await fetchWithTimeout('Ollama', url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: this.options.model || DEFAULT_MODEL,
          prompt,
          stream: false,
          options: { temperature: 0.3 },
        }),
      });
    } catch (error) {
      throw new Error(`Could not reach Ollama at ${this.options.baseUrl}. Is it running?`);
    }

    if (!response.ok) {
      throw await apiError('Ollama', response);
    }

    const data = (await response.json()) as { response?: string };
    return (data.response ?? '').trim();
  }
}
