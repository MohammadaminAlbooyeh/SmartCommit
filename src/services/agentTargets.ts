import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as vscode from 'vscode';
import { logError, logInfo } from '../utils/logger';

/** A chat agent in VS Code that a prompt can be handed to. */
interface AgentTarget {
  id: string;
  label: string;
  /** Present when the agent is installed (an extension id) or available (a command id). */
  extensionId?: string;
  command?: string;
  /** Puts the prompt into the agent's input. Returns false when the user must paste it. */
  send(prompt: string, extensionId?: string): Promise<boolean>;
}

/** '<view id>.focus' for each view the extension contributes: opens its chat panel without knowing its commands. */
function viewFocusCommands(extensionId: string): string[] {
  const views = vscode.extensions.getExtension(extensionId)?.packageJSON?.contributes?.views ?? {};
  return Object.values(views as Record<string, { id: string }[]>)
    .flat()
    .map((v) => `${v.id}.focus`);
}

/** Copies the prompt and opens the agent's chat: these agents have no command that accepts text. */
function viaClipboard(focusCommands: string[] = []): (prompt: string, extensionId?: string) => Promise<boolean> {
  return async (prompt, extensionId) => {
    await vscode.env.clipboard.writeText(prompt);
    const fallback = extensionId ? viewFocusCommands(extensionId) : [];
    for (const command of [...focusCommands, ...fallback]) {
      try {
        await vscode.commands.executeCommand(command);
        break;
      } catch {
        // Try the next command; versions differ.
      }
    }
    return false;
  };
}

const OPENCODE_TERMINAL = 'opencode';

/**
 * Types the prompt into opencode's input in its terminal, opening opencode first if needed.
 * Sent as a bracketed paste so line breaks do not submit it.
 */
async function sendToOpencode(prompt: string): Promise<boolean> {
  const find = () => vscode.window.terminals.find((t) => t.name === OPENCODE_TERMINAL);
  let terminal = find();
  if (!terminal) {
    await vscode.commands.executeCommand('opencode.openTerminal');
    for (let i = 0; i < 20 && !(terminal = find()); i++) {
      await new Promise((r) => setTimeout(r, 250));
    }
    if (!terminal) {
      throw new Error('opencode did not open.');
    }
    // Give opencode's interface time to start before typing into it.
    await new Promise((r) => setTimeout(r, 3000));
  }
  terminal.show();
  terminal.sendText(`\x1b[200~${prompt}\x1b[201~`, false);
  return true;
}

/**
 * Puts the prompt (already on the clipboard) into Claude Code's input.
 * With a session open for this workspace: focuses its input and pastes, because Claude Code refuses
 * a prompt for an open session ("Session is already open. Your prompt was not applied").
 * Without one: opens a new session with the prompt filled in.
 */
async function sendToClaudeCode(prompt: string): Promise<boolean> {
  const sessionId = latestClaudeSessionId();
  if (!sessionId) {
    logInfo('Send to Claude Code: no session for this workspace, opening a new one with the prompt');
    await vscode.commands.executeCommand('claude-vscode.editor.open', undefined, prompt);
    return true;
  }
  logInfo(`Send to Claude Code: session ${sessionId} exists, focusing its input and pasting`);
  // Throws if Claude Code cannot focus its input; then nothing is pasted anywhere else.
  await vscode.commands.executeCommand('claude-vscode.focus');
  await new Promise((r) => setTimeout(r, 400));
  await vscode.commands.executeCommand('editor.action.clipboardPasteAction');
  return true;
}

const TARGETS: AgentTarget[] = [
  {
    id: 'claude',
    label: 'Claude Code',
    extensionId: 'anthropic.claude-code',
    // Claude Code ignores a prompt for a session that is already open, so paste into its input instead.
    send: sendToClaudeCode,
  },
  {
    id: 'copilot',
    label: 'Copilot Chat',
    command: 'workbench.action.chat.open',
    // Official: fills the chat input without sending.
    send: async (prompt) => {
      await vscode.commands.executeCommand('workbench.action.chat.open', { query: prompt, isPartialQuery: true });
      return true;
    },
  },
  { id: 'opencode', label: 'opencode', extensionId: 'sst-dev.opencode', send: sendToOpencode },
  { id: 'codex', label: 'Codex', extensionId: 'openai.chatgpt', send: viaClipboard(['chatgpt.sidebarView.focus', 'chatgpt.openSidebar']) },
  { id: 'cline', label: 'Cline', extensionId: 'saoudrizwan.claude-dev', send: viaClipboard(['cline.focusChatInput', 'claude-dev.SidebarProvider.focus']) },
  { id: 'kilo', label: 'Kilo Code', extensionId: 'kilocode.kilo-code', send: viaClipboard(['kilo-code.SidebarProvider.focus']) },
  { id: 'blackbox', label: 'Blackbox Agent', extensionId: 'blackboxapp.blackboxagent', send: viaClipboard(['blackboxai-dev.SidebarProvider.focus']) },
  { id: 'antigravity', label: 'Antigravity', extensionId: 'google.google-antigravity', send: viaClipboard(['antigravity.panel.focus']) },
  { id: 'codegeex', label: 'CodeGeeX', extensionId: 'aminer.codegeex', send: viaClipboard(['codegeex.chat.focus', 'codegeex-qa.focus']) },
  // Shown only when installed; their chat view is found from the extension's own manifest.
  { id: 'roo', label: 'Roo Code', extensionId: 'rooveterinaryinc.roo-cline', send: viaClipboard() },
  { id: 'continue', label: 'Continue', extensionId: 'continue.continue', send: viaClipboard(['continue.focusContinueInput']) },
  { id: 'geminiAssist', label: 'Gemini Code Assist', extensionId: 'google.geminicodeassist', send: viaClipboard() },
  { id: 'amazonq', label: 'Amazon Q', extensionId: 'amazonwebservices.amazon-q-vscode', send: viaClipboard() },
  { id: 'augment', label: 'Augment', extensionId: 'augment.vscode-augment', send: viaClipboard() },
  { id: 'qodo', label: 'Qodo Gen', extensionId: 'codium.codium', send: viaClipboard() },
  { id: 'zencoder', label: 'Zencoder', extensionId: 'zencoderai.zencoder', send: viaClipboard() },
  { id: 'cody', label: 'Cody', extensionId: 'sourcegraph.cody-ai', send: viaClipboard() },
  { id: 'windsurf', label: 'Windsurf (Codeium)', extensionId: 'codeium.codeium', send: viaClipboard() },
  { id: 'tabnine', label: 'Tabnine', extensionId: 'tabnine.tabnine-vscode', send: viaClipboard() },
  { id: 'blackboxChat', label: 'Blackbox AI', extensionId: 'blackboxapp.blackbox', send: viaClipboard(['blackbox.showChat']) },
];

/** The agents installed in this VS Code, in TARGETS order. */
export async function availableAgents(): Promise<{ id: string; label: string }[]> {
  const commands = new Set(await vscode.commands.getCommands(true));
  return TARGETS.filter((t) =>
    t.extensionId ? !!vscode.extensions.getExtension(t.extensionId) : !!t.command && commands.has(t.command)
  ).map(({ id, label }) => ({ id, label }));
}

/**
 * Hands the prompt to the agent. Returns 'inserted' when it is in the agent's input,
 * 'copied' when the user must paste it there.
 */
export async function sendToAgent(agentId: string, prompt: string): Promise<'inserted' | 'copied'> {
  const target = TARGETS.find((t) => t.id === agentId);
  if (!target) {
    throw new Error('Unknown agent. Pick one from the list.');
  }
  // Always on the clipboard too: an agent that is busy or has text in its input ignores inserted text.
  await vscode.env.clipboard.writeText(prompt);
  logInfo(`Send to ${target.label}: ${prompt.length} characters, copied to the clipboard`);
  try {
    const inserted = await target.send(prompt, target.extensionId);
    logInfo(`Send to ${target.label}: ${inserted ? 'command ran, text handed to the agent' : 'agent opened, user pastes'}`);
    return inserted ? 'inserted' : 'copied';
  } catch (error) {
    logError(`Send to ${target.label} failed; the prompt is on the clipboard`, error);
    // The agent's command changed or failed: fall back to the clipboard.
    await vscode.env.clipboard.writeText(prompt);
    return 'copied';
  }
}

/**
 * Id of the most recently active Claude Code session for this workspace, or undefined for none.
 * Claude Code keeps each session as ~/.claude/projects/<workspace path with non-alphanumerics as '-'>/<id>.jsonl.
 */
function latestClaudeSessionId(): string | undefined {
  const root = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
  if (!root) {
    return undefined;
  }
  const dir = path.join(os.homedir(), '.claude', 'projects', root.replace(/[^a-zA-Z0-9]/g, '-'));
  logInfo(`Looking for Claude Code sessions in ${dir}`);
  try {
    const newest = fs
      .readdirSync(dir)
      .filter((f) => /^[0-9a-f-]{36}\.jsonl$/.test(f))
      .map((f) => ({ f, t: fs.statSync(path.join(dir, f)).mtimeMs }))
      .sort((x, y) => y.t - x.t)[0];
    return newest?.f.slice(0, -'.jsonl'.length);
  } catch {
    return undefined;
  }
}
