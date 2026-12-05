import * as vscode from 'vscode';
import { generateCommitCommand, regenerateCommitCommand } from '../commands/generateCommit';
import { clearApiKeyCommand, setApiKeyCommand } from '../commands/apiKeyCommands';

export function registerCommands(context: vscode.ExtensionContext): void {
  context.subscriptions.push(
    vscode.commands.registerCommand('smartcommit.generateCommit', (scmArg?: unknown) =>
      generateCommitCommand(context, { scmArg })
    ),
    vscode.commands.registerCommand('smartcommit.regenerateCommit', (scmArg?: unknown) =>
      regenerateCommitCommand(context, scmArg)
    ),
    vscode.commands.registerCommand('smartcommit.setApiKey', () => setApiKeyCommand(context)),
    vscode.commands.registerCommand('smartcommit.clearApiKey', () => clearApiKeyCommand(context))
  );
}
