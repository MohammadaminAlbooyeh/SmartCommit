export interface AiProvider {
  generateCommitMessage(prompt: string, model?: string): Promise<string>;
}

export interface AiProviderOptions {
  apiKey: string;
  model?: string;
}
