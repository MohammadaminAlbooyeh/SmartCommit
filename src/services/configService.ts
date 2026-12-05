import * as vscode from 'vscode';

export type Provider = 'openai' | 'anthropic' | 'gemini' | 'ollama';
export type CommitStyle = 'conventional' | 'descriptive' | 'minimal' | 'formal';

export const PROVIDERS: Provider[] = ['anthropic', 'openai', 'gemini', 'ollama'];

export interface SmartCommitConfig {
  provider: Provider;
  model: string;
  commitStyle: CommitStyle;
  customTemplate: string;
  maxDiffChars: number;
  excludeFiles: string[];
  ollamaUrl: string;
}

const SECRET_KEY_PREFIX = 'smartcommit.apiKey.';

export function getConfig(): SmartCommitConfig {
  const config = vscode.workspace.getConfiguration('smartcommit');
  return {
    provider: config.get<Provider>('provider', 'anthropic'),
    model: config.get<string>('model', ''),
    commitStyle: config.get<CommitStyle>('commitStyle', 'conventional'),
    customTemplate: config.get<string>('customTemplate', ''),
    maxDiffChars: config.get<number>('maxDiffChars', 15000),
    excludeFiles: config.get<string[]>('excludeFiles', []),
    ollamaUrl: config.get<string>('ollamaUrl', 'http://localhost:11434'),
  };
}

export function providerNeedsKey(provider: Provider): boolean {
  return provider !== 'ollama';
}

/** Moves a plain-text key from settings into SecretStorage and clears the setting. */
async function migrateLegacyKey(context: vscode.ExtensionContext, provider: Provider): Promise<string | undefined> {
  const config = vscode.workspace.getConfiguration('smartcommit');
  const legacyKey = config.get<string>('apiKey', '');
  if (!legacyKey) {
    return undefined;
  }
  await context.secrets.store(`${SECRET_KEY_PREFIX}${provider}`, legacyKey);
  for (const target of [vscode.ConfigurationTarget.Global, vscode.ConfigurationTarget.Workspace]) {
    try {
      await config.update('apiKey', undefined, target);
    } catch {
      // Setting not defined at this level.
    }
  }
  vscode.window.showInformationMessage('SmartCommit: Your API key was moved from settings to secure storage.');
  return legacyKey;
}

export async function promptAndStoreApiKey(
  context: vscode.ExtensionContext,
  provider: Provider
): Promise<string | undefined> {
  const apiKey = await vscode.window.showInputBox({
    prompt: `Enter your ${provider} API key`,
    password: true,
    ignoreFocusOut: true,
  });
  if (apiKey) {
    await context.secrets.store(`${SECRET_KEY_PREFIX}${provider}`, apiKey.trim());
    return apiKey.trim();
  }
  return undefined;
}

export async function getApiKey(
  context: vscode.ExtensionContext,
  provider: Provider
): Promise<string | undefined> {
  if (!providerNeedsKey(provider)) {
    return '';
  }
  return (
    (await context.secrets.get(`${SECRET_KEY_PREFIX}${provider}`)) ??
    (await migrateLegacyKey(context, provider)) ??
    (await promptAndStoreApiKey(context, provider))
  );
}

export async function clearApiKey(context: vscode.ExtensionContext, provider: Provider): Promise<void> {
  await context.secrets.delete(`${SECRET_KEY_PREFIX}${provider}`);
}
