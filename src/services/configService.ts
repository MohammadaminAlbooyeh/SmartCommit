import * as vscode from 'vscode';

export type Provider = 'openai' | 'anthropic' | 'gemini' | 'ollama';
export type CommitStyle = 'conventional' | 'descriptive' | 'minimal';

export interface SmartCommitConfig {
  provider: Provider;
  model: string;
  commitStyle: CommitStyle;
}

const SECRET_KEY_PREFIX = 'smartcommit.apiKey.';

export function getConfig(): SmartCommitConfig {
  const config = vscode.workspace.getConfiguration('smartcommit');
  return {
    provider: config.get<Provider>('provider', 'anthropic'),
    model: config.get<string>('model', ''),
    commitStyle: config.get<CommitStyle>('commitStyle', 'conventional'),
  };
}

export async function getApiKey(
  context: vscode.ExtensionContext,
  provider: Provider
): Promise<string | undefined> {
  const secretKey = `${SECRET_KEY_PREFIX}${provider}`;
  let apiKey = await context.secrets.get(secretKey);

  if (!apiKey) {
    const legacyKey = vscode.workspace.getConfiguration('smartcommit').get<string>('apiKey', '');
    if (legacyKey) {
      apiKey = legacyKey;
    }
  }

  if (!apiKey) {
    apiKey = await vscode.window.showInputBox({
      prompt: `Enter your ${provider} API key`,
      password: true,
      ignoreFocusOut: true,
    });

    if (apiKey) {
      await context.secrets.store(secretKey, apiKey);
    }
  }

  return apiKey;
}
