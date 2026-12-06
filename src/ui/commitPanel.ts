import * as vscode from 'vscode';
import {
  CommitStyle,
  PROVIDERS,
  PROVIDER_MODELS,
  Provider,
  clearApiKey,
  getConfig,
  getStoredApiKey,
  looksLikeApiKey,
  providerNeedsKey,
  storeApiKey,
} from '../services/configService';
import { availableAgents, sendToAgent } from '../services/agentTargets';
import { transcribe } from '../services/transcribeService';
import { GitService } from '../services/gitService';
import { listModels, providerModelId, runPrompt } from '../services/modelService';
import { GitRepository, getGitApi, pickRepository } from '../services/repositoryPicker';
import { buildAgentPrompt, buildImprovePrompt, cleanCommitMessage, truncateDiff } from '../utils/promptBuilder';
import { logError } from '../utils/logger';

/** commit: write a commit message. agent: rewrite a request as a prompt for Claude Code. */
type PanelMode = 'commit' | 'agent';

const SELECTED_AGENT_KEY = 'smartcommit.panel.agent';
const SELECTED_MODEL_KEY = 'smartcommit.panel.model';

type FromWebview =
  | { type: 'ready' }
  | { type: 'refreshModels' }
  | { type: 'selectModel'; modelId: string }
  | { type: 'improve'; draft: string; modelId: string; style: CommitStyle; mode?: PanelMode }
  | { type: 'cancel' }
  | { type: 'transcribe'; audio: string; mime: string }
  | { type: 'copy'; text: string }
  | { type: 'commit'; message: string; push?: boolean }
  | { type: 'toScm'; message: string }
  | { type: 'toAgent'; message: string; agentId: string; mode?: PanelMode }
  | { type: 'selectAgent'; agentId: string }
  | { type: 'getSettings'; provider: Provider }
  | { type: 'saveSettings'; provider: Provider; apiKey: string; model: string }
  | { type: 'clearKey'; provider: Provider };

export class CommitPanelProvider implements vscode.WebviewViewProvider {
  static readonly viewId = 'smartcommit.commitView';

  private view?: vscode.WebviewView;
  private running?: vscode.CancellationTokenSource;

  constructor(private readonly context: vscode.ExtensionContext) {
    context.subscriptions.push(
      vscode.lm.onDidChangeChatModels(() => this.sendModels()),
      vscode.workspace.onDidChangeConfiguration((e) => {
        if (e.affectsConfiguration('smartcommit')) {
          this.sendModels();
          this.sendSettings();
        }
      })
    );
    this.watchRepositories();
  }

  /** Keeps the "N files staged" line current as the user stages and commits. */
  private watchRepositories(): void {
    const api = getGitApi();
    if (!api) {
      // The git extension may activate after us; try again shortly.
      setTimeout(() => this.watchRepositories(), 2000);
      return;
    }
    const watch = (repo: GitRepository) =>
      this.context.subscriptions.push(repo.state.onDidChange(() => this.sendStatus()));
    api.repositories.forEach(watch);
    this.context.subscriptions.push(
      api.onDidOpenRepository((repo) => {
        watch(repo);
        this.sendStatus();
      })
    );
    this.sendStatus();
  }

  private async sendStatus(): Promise<void> {
    if (!this.view) {
      return;
    }
    const api = getGitApi();
    const repos = api?.repositories ?? [];
    if (repos.length === 0) {
      this.post({ type: 'status', repo: '', staged: 0, hasRepo: false });
      return;
    }
    const activeUri = vscode.window.activeTextEditor?.document.uri;
    const repo = (activeUri && api?.getRepository(activeUri)) || repos[0];
    this.post({
      type: 'status',
      repo: repo.rootUri.path.split('/').pop() ?? '',
      staged: repo.state.indexChanges.length,
      hasRepo: true,
      multiple: repos.length > 1,
    });
  }

  resolveWebviewView(view: vscode.WebviewView): void {
    this.view = view;
    const mediaUri = vscode.Uri.joinPath(this.context.extensionUri, 'media');
    view.webview.options = { enableScripts: true, localResourceRoots: [mediaUri] };
    view.webview.html = this.html(view.webview, mediaUri);
    view.webview.onDidReceiveMessage((msg: FromWebview) => this.onMessage(msg));
    view.onDidDispose(() => this.running?.cancel());
    view.onDidChangeVisibility(() => view.visible && this.sendStatus());
  }

  private post(message: unknown): void {
    this.view?.webview.postMessage(message);
  }

  private async sendModels(): Promise<void> {
    if (!this.view) {
      return;
    }
    const models = await listModels();
    const saved = this.context.globalState.get<string>(SELECTED_MODEL_KEY);
    const selected = models.some((m) => m.id === saved) ? saved : providerModelId(getConfig().provider);
    this.post({
      type: 'models',
      models,
      selected,
      style: getConfig().commitStyle,
      customTemplate: !!getConfig().customTemplate.trim(),
    });
  }

  private async onMessage(msg: FromWebview): Promise<void> {
    switch (msg.type) {
      case 'ready':
        this.sendStatus();
        this.sendAgents();
        this.sendSettings();
        return this.sendModels();
      case 'refreshModels':
        return this.sendModels();
      case 'selectModel':
        await this.context.globalState.update(SELECTED_MODEL_KEY, msg.modelId);
        return;
      case 'improve':
        return this.improve(msg.draft, msg.modelId, msg.style, msg.mode ?? 'commit');
      case 'transcribe':
        return this.transcribeVoice(msg.audio, msg.mime);
      case 'copy':
        await vscode.env.clipboard.writeText(msg.text);
        this.post({ type: 'copied' });
        return;
      case 'cancel':
        this.running?.cancel();
        return;
      case 'commit':
        return this.commit(msg.message, !!msg.push);
      case 'toScm':
        return this.toScm(msg.message);
      case 'toAgent':
        return this.toAgent(msg.message, msg.agentId, msg.mode ?? 'commit');
      case 'selectAgent':
        await this.context.globalState.update(SELECTED_AGENT_KEY, msg.agentId);
        return;
      case 'getSettings':
        return this.sendSettings(msg.provider);
      case 'saveSettings':
        return this.saveSettings(msg.provider, msg.apiKey, msg.model);
      case 'clearKey':
        if (PROVIDERS.includes(msg.provider)) {
          await clearApiKey(this.context, msg.provider);
          this.post({ type: 'settingsSaved', message: 'API key removed.' });
        }
        return this.sendSettings(msg.provider);
    }
  }

  /** Tells the settings form what is stored for a provider (the configured one by default). */
  private async sendSettings(provider: Provider = getConfig().provider): Promise<void> {
    if (!this.view || !PROVIDERS.includes(provider)) {
      return;
    }
    const config = getConfig();
    this.post({
      type: 'settings',
      provider,
      needsKey: providerNeedsKey(provider),
      hasKey: providerNeedsKey(provider) && !!(await getStoredApiKey(this.context, provider)),
      // The model setting belongs to the configured provider only.
      model: provider === config.provider ? config.model : '',
      defaultModel: PROVIDER_MODELS[provider].default,
      suggestions: PROVIDER_MODELS[provider].suggestions,
    });
  }

  /** Makes the provider the configured one, with this model, and stores the key if one was typed. */
  private async saveSettings(provider: Provider, apiKey: string, model: string): Promise<void> {
    if (!PROVIDERS.includes(provider)) {
      return;
    }
    if (looksLikeApiKey(model)) {
      this.post({
        type: 'settingsError',
        message: 'That looks like an API key, not a model name. Put it in the API key field and leave Model name empty or use a name like gemini-flash-latest.',
      });
      return;
    }
    try {
      if (apiKey.trim() && providerNeedsKey(provider)) {
        await storeApiKey(this.context, provider, apiKey);
      }
      const settings = vscode.workspace.getConfiguration('smartcommit');
      await settings.update('provider', provider, vscode.ConfigurationTarget.Global);
      await settings.update('model', model.trim(), vscode.ConfigurationTarget.Global);
      // Use the provider just set up for the next Improve.
      await this.context.globalState.update(SELECTED_MODEL_KEY, providerModelId(provider));
      await this.sendModels();
      await this.sendSettings(provider);
      this.post({ type: 'settingsSaved', message: 'Settings saved.', goHome: true });
    } catch (error) {
      logError('Panel: saving settings failed', error);
      this.post({ type: 'settingsError', message: describeError(error) });
    }
  }

  private async improve(draft: string, modelId: string, style: CommitStyle, mode: PanelMode): Promise<void> {
    this.running?.cancel();
    const cts = new vscode.CancellationTokenSource();
    this.running = cts;
    this.post({ type: 'busy', busy: true });
    try {
      let prompt: string;
      if (mode === 'agent') {
        if (!draft.trim()) {
          throw new Error('Write what you want to ask the agent first.');
        }
        prompt = buildAgentPrompt(draft);
      } else {
        const diff = await this.stagedDiff();
        if (!draft.trim() && !diff.trim()) {
          throw new Error('Write a draft or stage some changes first.');
        }
        prompt = buildImprovePrompt(draft, diff, style, getConfig().customTemplate);
      }
      const result = await runPrompt(
        this.context,
        modelId,
        prompt,
        (text) => this.post({ type: 'chunk', text }),
        cts.token
      );
      if (!cts.token.isCancellationRequested) {
        const message = mode === 'agent' ? result.trim() : cleanCommitMessage(result);
        if (!message) {
          throw new Error('The model returned an empty message.');
        }
        this.post({ type: 'done', text: message });
      }
    } catch (error) {
      if (!cts.token.isCancellationRequested) {
        logError('Panel: improve failed', error);
        this.post({ type: 'error', message: describeError(error) });
      }
    } finally {
      if (this.running === cts) {
        this.running = undefined;
      }
      cts.dispose();
      this.post({ type: 'busy', busy: false });
    }
  }

  private async transcribeVoice(audio: string, mime: string): Promise<void> {
    try {
      const text = await transcribe(this.context, audio, mime);
      if (!text) {
        throw new Error('No speech was heard. Try again a bit closer to the microphone.');
      }
      this.post({ type: 'transcript', text });
    } catch (error) {
      logError('Panel: transcription failed', error);
      this.post({ type: 'voiceError', message: describeError(error) });
    }
  }

  /** Staged diff of the current repository, or '' if there is none. */
  private async stagedDiff(): Promise<string> {
    const repo = await pickRepository();
    const root = repo?.rootUri.fsPath ?? vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
    if (!root) {
      return '';
    }
    const git = new GitService(root);
    if (!(await git.isGitRepository()) || !(await git.hasStagedChanges())) {
      return '';
    }
    const config = getConfig();
    return truncateDiff(await git.getStagedDiff(config.excludeFiles), config.maxDiffChars);
  }

  private async commit(message: string, push: boolean): Promise<void> {
    if (!message.trim()) {
      this.post({ type: 'error', message: 'The commit message is empty.' });
      return;
    }
    const repo = await pickRepository();
    if (!repo) {
      this.post({ type: 'error', message: 'No git repository found.' });
      return;
    }
    if (!(await new GitService(repo.rootUri.fsPath).hasStagedChanges())) {
      this.post({ type: 'error', message: 'No staged changes to commit. Stage files first.' });
      return;
    }
    this.post({ type: 'committing', active: true, push });
    try {
      await repo.commit(message.trim());
      this.post({ type: 'committed' });
      this.sendStatus();
    } catch (error) {
      logError('Panel: commit failed', error);
      this.post({ type: 'error', message: describeError(error) });
      this.post({ type: 'committing', active: false });
      return;
    }
    if (!push) {
      this.post({ type: 'committing', active: false });
      vscode.window.showInformationMessage('Prompt Ninja: Changes committed.');
      return;
    }
    try {
      await pushRepository(repo);
      vscode.window.showInformationMessage('Prompt Ninja: Changes committed and pushed.');
    } catch (error) {
      logError('Panel: push failed', error);
      this.post({ type: 'error', message: `Committed, but the push failed: ${describeError(error)}` });
    } finally {
      this.post({ type: 'committing', active: false });
    }
  }

  private async sendAgents(): Promise<void> {
    const agents = await availableAgents();
    const saved = this.context.globalState.get<string>(SELECTED_AGENT_KEY);
    this.post({ type: 'agents', agents, selected: agents.some((a) => a.id === saved) ? saved : agents[0]?.id ?? '' });
  }

  /** Hands the text to the chosen agent's chat input, or copies it when the agent cannot take text. */
  private async toAgent(message: string, agentId: string, mode: PanelMode): Promise<void> {
    if (!message.trim()) {
      this.post({ type: 'error', message: 'The message is empty.' });
      return;
    }
    const prompt =
      mode === 'agent'
        ? message.trim()
        : `Commit the staged changes with this commit message:\n\n\`\`\`\n${message.trim()}\n\`\`\``;
    try {
      const outcome = await sendToAgent(agentId, prompt);
      this.post({
        type: 'sent',
        message: outcome === 'inserted' ? 'Sent to the agent’s input and copied. Press Enter there; if it is not there, paste with ⌘V (Ctrl+V).' : 'Copied. Click the agent’s input and press ⌘V (Ctrl+V), then Enter.',
      });
    } catch (error) {
      logError('Panel: sending to agent failed', error);
      this.post({ type: 'error', message: describeError(error) });
    }
  }

  private async toScm(message: string): Promise<void> {
    const repo = await pickRepository();
    if (repo) {
      repo.inputBox.value = message.trim();
      await vscode.commands.executeCommand('workbench.view.scm');
    } else {
      await vscode.env.clipboard.writeText(message.trim());
      vscode.window.showInformationMessage('Prompt Ninja: Message copied to clipboard.');
    }
  }

  private html(webview: vscode.Webview, mediaUri: vscode.Uri): string {
    const nonce = Array.from({ length: 32 }, () => Math.floor(Math.random() * 36).toString(36)).join('');
    const css = webview.asWebviewUri(vscode.Uri.joinPath(mediaUri, 'panel.css'));
    const js = webview.asWebviewUri(vscode.Uri.joinPath(mediaUri, 'panel.js'));
    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${webview.cspSource}; script-src 'nonce-${nonce}';">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<link href="${css}" rel="stylesheet">
</head>
<body>
  <div id="homeView">
  <div class="top-row">
  <header class="status" id="status">
    <span class="dot" id="statusDot"></span>
    <span id="statusText">Looking for a git repository…</span>
  </header>
  <button id="openSettings" class="icon-button" title="Settings" aria-label="Open settings">⚙</button>
  </div>

  <div class="segmented mode" id="mode" role="radiogroup" aria-label="What to write">
    <button role="radio" data-mode="agent" title="Rewrite your request as a prompt and send it to Claude Code">Prompt for agent</button>
    <button role="radio" data-mode="commit" title="Write a commit message for the staged changes">Commit message</button>
  </div>

  <section>
    <label for="draft" class="section-title" id="draftLabel">Your message</label>
    <div class="draft-wrap">
      <textarea id="draft" rows="4" dir="auto" placeholder="Describe your change in your own words, in any language.&#10;Leave empty to write one from the staged changes."></textarea>
      <button id="mic" class="icon-button mic" title="Speak in any language (Persian, Italian, English…)" aria-label="Record voice">🎤</button>
    </div>
    <div id="voiceStatus" class="saved" role="status"></div>
  </section>

  <button id="modelChip" class="model-chip" title="Change model in Settings"><span id="modelChipText">Model</span> <span id="modelChipWarn" class="warn-text"></span></button>

  <section id="styleSection">
    <div class="section-title">Style</div>
    <div class="segmented" id="style" role="radiogroup" aria-label="Commit style">
      <button role="radio" data-style="conventional" title="type(scope): description">Conventional</button>
      <button role="radio" data-style="minimal" title="One short line">Concise</button>
      <button role="radio" data-style="descriptive" title="Summary plus explanatory body">Descriptive</button>
      <button role="radio" data-style="formal" title="Precise, imperative, full sentences">Formal</button>
    </div>
    <div id="templateNote" class="saved" hidden>Your custom template (smartcommit.customTemplate) is used instead of the style.</div>
  </section>

  <button id="improve" class="primary wide">
    <span class="spinner" aria-hidden="true"></span>
    <span id="improveLabel">Improve ✨</span>
  </button>
  <div class="hint">⌘/Ctrl + Enter</div>

  <div id="error" class="error" role="alert" hidden></div>

  <section id="resultSection">
    <div class="result-header">
      <label for="result" class="section-title" id="resultLabel">Commit message</label>
      <span id="counter" class="counter"></span>
      <button id="copy" class="icon-button small" title="Copy" aria-label="Copy message">⧉</button>
    </div>
    <textarea id="result" rows="6" dir="auto" placeholder="The improved message appears here. You can edit it before committing."></textarea>
  </section>

  <div class="row actions" id="commitActions">
    <button id="commitPush" class="primary">⇡ Commit &amp; Push</button>
    <button id="commit" class="secondary">✓ Commit</button>
    <button id="toScm" class="secondary">Send to commit box</button>
  </div>
  <div class="row actions send-row">
    <button id="copyText" class="secondary" title="Copy the text to paste anywhere">⧉ Copy</button>
    <button id="toClaude" class="secondary">Send</button>
    <select id="agent" title="Agent to send to" aria-label="Agent to send to"></select>
  </div>
  <div id="sent" class="saved" role="status"></div>
  </div>

  <div id="settingsView" hidden>
    <div class="page-header">
      <button id="back" class="icon-button" title="Back" aria-label="Back to home">←</button>
      <span class="page-title">Settings</span>
    </div>
    <p class="intro">Choose the model that rewrites your messages. Prompt Ninja providers need an API key.</p>
    <label for="model" class="field-label">Model</label>
    <div class="row">
      <select id="model" title="Model or agent" hidden></select>
      <div class="picker" id="picker">
        <button id="pickerButton" class="picker-button" aria-haspopup="listbox" aria-expanded="false">
          <span id="pickerLabel" class="picker-label">Choose a model</span><span class="chevron">▾</span>
        </button>
        <div id="pickerList" class="picker-list" role="listbox" hidden></div>
      </div>
      <button id="refresh" class="icon-button" title="Refresh model list" aria-label="Refresh model list">↻</button>
    </div>
    <div id="sProviderBlock">
    <div id="sKeyBlock">
      <label for="sKey" class="field-label">API key <span id="sKeyState" class="key-state"></span></label>
      <div class="row">
        <input id="sKey" type="password" autocomplete="off" spellcheck="false" placeholder="Paste your API key">
        <button id="sClearKey" class="secondary" title="Remove the stored key">Clear</button>
      </div>
    </div>
    <label for="sModel" class="field-label">Model name <span class="key-state">(empty = default)</span></label>
    <input id="sModel" list="sModelList" autocomplete="off" spellcheck="false">
    <datalist id="sModelList"></datalist>
    <button id="sSave" class="primary wide-small">Save</button>
    <div id="sSaved" class="saved" role="status"></div>
    <div id="sError" class="error" role="alert" hidden></div>
    </div>
    <div id="sModelSummary" class="saved"></div>
    <button id="done" class="secondary wide-small">Done</button>
  </div>
  <script nonce="${nonce}" src="${js}"></script>
</body>
</html>`;
  }
}

/** Pushes the current branch, setting its upstream on the first push. */
async function pushRepository(repo: GitRepository): Promise<void> {
  const head = repo.state.HEAD;
  if (head?.upstream || !head?.name) {
    return repo.push();
  }
  const remote = repo.state.remotes.find((r) => r.name === 'origin') ?? repo.state.remotes[0];
  if (!remote) {
    throw new Error('This repository has no remote to push to.');
  }
  return repo.push(remote.name, head.name, true);
}

function describeError(error: unknown): string {
  if (error instanceof vscode.LanguageModelError) {
    if (error.code === vscode.LanguageModelError.NoPermissions.name) {
      return 'Permission to use this model was not granted.';
    }
    if (error.code === vscode.LanguageModelError.Blocked.name) {
      return 'The request was blocked (quota or content filter). Try again later or pick another model.';
    }
  }
  return error instanceof Error ? error.message : String(error);
}
