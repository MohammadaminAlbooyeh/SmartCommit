import * as vscode from 'vscode';
import { PROVIDERS, Provider, getConfig, getStoredApiKey, providerNeedsKey } from './configService';
import { createProvider } from './providerFactory';

/** Ids of SmartCommit's own providers look like 'provider:gemini'. */
const PROVIDER_PREFIX = 'provider:';

export const PROVIDER_LABELS: Record<Provider, string> = {
  gemini: 'Gemini (free tier)',
  anthropic: 'Anthropic Claude',
  openai: 'OpenAI',
  ollama: 'Ollama (local, free)',
};

export function providerModelId(provider: Provider): string {
  return `${PROVIDER_PREFIX}${provider}`;
}

const LM_PREFIX = 'lm:';

export interface ModelChoice {
  id: string;
  label: string;
  /** Shown after the label, e.g. the model name or vendor. Empty for none. */
  detail: string;
  group: 'SmartCommit' | 'VS Code models';
  /** Short faded note after the name, e.g. 'free'. Empty for none. */
  badge: string;
}

/** Notes on cost and keys, shown faded in the model list. */
const PROVIDER_BADGES: Record<Provider, string> = {
  gemini: 'free tier · needs key',
  anthropic: 'needs key',
  openai: 'needs key',
  ollama: 'free · no key',
};

/** Every chat model VS Code exposes (Copilot and other agents), plus SmartCommit's own provider. */
export async function listModels(): Promise<ModelChoice[]> {
  const config = getConfig();
  // Gemini first: it has a free tier. Then the provider from settings, then the rest.
  const order = [...new Set<Provider>(['gemini', config.provider, ...PROVIDERS])];
  const choices: ModelChoice[] = order.map((p) => ({
    id: providerModelId(p),
    label: PROVIDER_LABELS[p],
    detail: p === config.provider && config.model ? config.model : '',
    group: 'SmartCommit',
    badge: PROVIDER_BADGES[p],
  }));
  try {
    const models = await vscode.lm.selectChatModels();
    for (const m of models) {
      // Runs on the user's VS Code sign-in (e.g. Copilot): no key needed here.
      choices.push({ id: `${LM_PREFIX}${m.id}`, label: m.name, detail: m.vendor, group: 'VS Code models', badge: 'free · no key' });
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

  if (!modelId.startsWith(PROVIDER_PREFIX)) {
    throw new Error('Unknown model. Pick one from the list.');
  }
  const provider = modelId.slice(PROVIDER_PREFIX.length) as Provider;
  if (!PROVIDERS.includes(provider)) {
    throw new Error(`Unknown provider "${provider}".`);
  }
  const config = getConfig();
  // The model setting belongs to the configured provider; other providers use their default.
  const model = provider === config.provider ? config.model : '';
  // Never open a key prompt from the panel: it appears far from the panel and the request waits on it unseen.
  const apiKey = providerNeedsKey(provider) ? await getStoredApiKey(context, provider) : '';
  if (apiKey === undefined) {
    throw new Error(`No API key saved for ${PROVIDER_LABELS[provider]}. Open Settings (⚙) and add one.`);
  }
  const text = await createProvider({ ...config, provider, model }, apiKey).generateCommitMessage(prompt);
  onChunk(text);
  return text;
}
