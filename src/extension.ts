import * as vscode from 'vscode';
import { registerCommands } from './ui/scmButton';
import { CommitPanelProvider } from './ui/commitPanel';
import { logInfo } from './utils/logger';

export function activate(context: vscode.ExtensionContext): void {
  logInfo('SmartCommit extension activated.');
  registerCommands(context);
  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider(CommitPanelProvider.viewId, new CommitPanelProvider(context), {
      webviewOptions: { retainContextWhenHidden: true },
    }),
    vscode.commands.registerCommand('smartcommit.openPanel', () =>
      vscode.commands.executeCommand(`${CommitPanelProvider.viewId}.focus`)
    )
  );
}

export function deactivate(): void {
  // Nothing to clean up.
}
