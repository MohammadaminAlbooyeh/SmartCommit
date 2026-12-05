export interface AiProvider {
  generateCommitMessage(prompt: string): Promise<string>;
}

export interface AiProviderOptions {
  apiKey: string;
  model?: string;
}
