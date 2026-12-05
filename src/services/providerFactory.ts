import { AiProvider } from './aiProvider';
import { SmartCommitConfig } from './configService';
import { AnthropicProvider } from './providers/anthropicProvider';
import { GeminiProvider } from './providers/geminiProvider';
import { OllamaProvider } from './providers/ollamaProvider';
import { OpenAiProvider } from './providers/openaiProvider';

export function createProvider(config: SmartCommitConfig, apiKey: string): AiProvider {
  const model = config.model || undefined;
  switch (config.provider) {
    case 'openai':
      return new OpenAiProvider({ apiKey, model });
    case 'gemini':
      return new GeminiProvider({ apiKey, model });
    case 'ollama':
      return new OllamaProvider({ baseUrl: config.ollamaUrl, model });
    case 'anthropic':
      return new AnthropicProvider({ apiKey, model });
    default:
      throw new Error(`Unknown provider "${config.provider}".`);
  }
}
