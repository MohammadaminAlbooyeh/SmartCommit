import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as vscode from 'vscode';

/** A chat agent in VS Code that a prompt can be handed to. */
interface AgentTarget {
  id: string;
  label: string;
  /** Present when the agent is installed (an extension id) or available (a command id). */
  extensionId?: string;
  command?: string;
  /** Puts the prompt into the agent's input. Returns false when the user must paste it. */
  send(prompt: string): Promise<boolean>;
}

/** Copies the prompt and opens the agent's chat: these agents have no command that accepts text. */
function viaClipboard(focusCommands: string[]): (prompt: string) => Promise<boolean> {
  return async (prompt) => {
    await vscode.env.clipboard.writeText(prompt);
    for (const command of focusCommands) {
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

const TARGETS: AgentTarget[] = [
  {
    id: 'claude',
    label: 'Claude Code',
    extensionId: 'anthropic.claude-code',
    // Internal Claude Code command: (sessionId, initialPrompt). Targets the session open for this workspace.
    send: async (prompt) => {
      await vscode.commands.executeCommand('claude-vscode.editor.open', latestClaudeSessionId(), prompt);
      return true;
    },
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
  { id: 'codex', label: 'Codex', extensionId: 'openai.chatgpt', send: viaClipboard(['chatgpt.sidebarView.focus', 'chatgpt.openSidebar']) },
  { id: 'cline', label: 'Cline', extensionId: 'saoudrizwan.claude-dev', send: viaClipboard(['cline.focusChatInput', 'claude-dev.SidebarProvider.focus']) },
  { id: 'kilo', label: 'Kilo Code', extensionId: 'kilocode.kilo-code', send: viaClipboard(['kilo-code.SidebarProvider.focus']) },
  { id: 'blackbox', label: 'Blackbox Agent', extensionId: 'blackboxapp.blackboxagent', send: viaClipboard(['blackboxai-dev.SidebarProvider.focus']) },
  { id: 'antigravity', label: 'Antigravity', extensionId: 'google.google-antigravity', send: viaClipboard(['antigravity.panel.focus']) },
  { id: 'codegeex', label: 'CodeGeeX', extensionId: 'aminer.codegeex', send: viaClipboard(['codegeex.chat.focus', 'codegeex-qa.focus']) },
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
  try {
    return (await target.send(prompt)) ? 'inserted' : 'copied';
  } catch {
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
