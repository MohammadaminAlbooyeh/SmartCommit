import * as vscode from 'vscode';
import { registerCommands } from './ui/scmButton';
import { logInfo } from './utils/logger';

export function activate(context: vscode.ExtensionContext): void {
  logInfo('SmartCommit extension activated.');
  registerCommands(context);
}

export function deactivate(): void {
  // Nothing to clean up.
}
