import * as vscode from 'vscode';

const channel = vscode.window.createOutputChannel('Prompt Ninja');

export function logInfo(message: string): void {
  channel.appendLine(`[INFO] ${message}`);
}

export function logError(message: string, error?: unknown): void {
  channel.appendLine(`[ERROR] ${message}`);
  if (error instanceof Error) {
    channel.appendLine(error.stack ?? error.message);
  } else if (error !== undefined) {
    channel.appendLine(String(error));
  }
}

export function showChannel(): void {
  channel.show();
}
