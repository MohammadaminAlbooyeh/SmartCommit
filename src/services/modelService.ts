import * as vscode from 'vscode';
import { getApiKey, getConfig } from './configService';
import { createProvider } from './providerFactory';

/** Id of the entry that uses SmartCommit's own configured provider. */
export const PROVIDER_MODEL_ID = 'smartcommit:provider';
const LM_PREFIX = 'lm:';

export interface ModelChoice {
  id: string;
  label: string;
  detail: string;
}

/** Every chat model VS Code exposes (Copilot and other agents), plus SmartCommit's own provider. */
export async function listModels(): Promise<ModelChoice[]> {
  const config = getConfig();
  const choices: ModelChoice[] = [
    {
      id: PROVIDER_MODEL_ID,
      label: `SmartCommit: ${config.provider}${config.model ? ` (${config.model})` : ''}`,
      detail: 'Provider from SmartCommit settings',
    },
  ];
  try {
    const models = await vscode.lm.selectChatModels();
    for (const m of models) {
      choices.push({ id: `${LM_PREFIX}${m.id}`, label: m.name, detail: m.vendor });
    }
  } catch {
    // Language Model API unavailable; only the provider entry is offered.
  }
  return choices;
}

/**
 * Sends the prompt to the chosen model and streams the reply through onChunk.
 * Returns the full reply.
 */
export async function runPrompt(
  context: vscode.ExtensionContext,
  modelId: string,
  prompt: string,
  onChunk: (text: string) => void,
  token: vscode.CancellationToken
): Promise<string> {
  if (modelId.startsWith(LM_PREFIX)) {
    const id = modelId.slice(LM_PREFIX.length);
    const [model] = await vscode.lm.selectChatModels({ id });
    if (!model) {
      throw new Error('The selected model is no longer available. Pick another one.');
    }
    const response = await model.sendRequest(
      [vscode.LanguageModelChatMessage.User(prompt)],
      { justification: 'SmartCommit uses this model to improve your commit message.' },
      token
    );
    let text = '';
    for await (const part of response.text) {
      text += part;
      onChunk(text);
    }
    return text;
  }

  const config = getConfig();
  const apiKey = await getApiKey(context, config.provider);
  if (apiKey === undefined) {
    throw new Error(`An API key for ${config.provider} is required.`);
  }
  const text = await createProvider(config, apiKey).generateCommitMessage(prompt);
  onChunk(text);
  return text;
}
