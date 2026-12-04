import * as vscode from 'vscode';
import { registerScmButton } from './ui/scmButton';
import { logInfo } from './utils/logger';

export function activate(context: vscode.ExtensionContext): void {
  logInfo('SmartCommit extension activated.');
  registerScmButton(context);
}

export function deactivate(): void {
  // Nothing to clean up.
}
