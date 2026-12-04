import * as vscode from 'vscode';
import { generateCommitCommand } from '../commands/generateCommit';

export function registerScmButton(context: vscode.ExtensionContext): void {
  const disposable = vscode.commands.registerCommand('smartcommit.generateCommit', () =>
    generateCommitCommand(context)
  );
  context.subscriptions.push(disposable);
}
