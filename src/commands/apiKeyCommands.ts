import * as vscode from 'vscode';
import {
  PROVIDERS,
  Provider,
  clearApiKey,
  getConfig,
  promptAndStoreApiKey,
  providerNeedsKey,
} from '../services/configService';

async function chooseProvider(placeHolder: string): Promise<Provider | undefined> {
  const current = getConfig().provider;
  const items = PROVIDERS.filter(providerNeedsKey).map((p) => ({
    label: p,
    description: p === current ? '(current)' : undefined,
  }));
  items.sort((a, b) => (a.label === current ? -1 : b.label === current ? 1 : 0));
  return (await vscode.window.showQuickPick(items, { placeHolder }))?.label as Provider | undefined;
}

export async function setApiKeyCommand(context: vscode.ExtensionContext): Promise<void> {
  const provider = await chooseProvider('Prompt Ninja: Set the API key for which provider?');
  if (provider && (await promptAndStoreApiKey(context, provider))) {
    vscode.window.showInformationMessage(`Prompt Ninja: ${provider} API key saved.`);
  }
}

export async function clearApiKeyCommand(context: vscode.ExtensionContext): Promise<void> {
  const provider = await chooseProvider('Prompt Ninja: Clear the API key for which provider?');
  if (provider) {
    await clearApiKey(context, provider);
    vscode.window.showInformationMessage(`Prompt Ninja: ${provider} API key removed.`);
  }
}
