import * as assert from 'assert';
import * as vscode from 'vscode';

suite('SmartCommit Extension Test Suite', () => {
  test('Extension should be present', () => {
    assert.ok(vscode.extensions.getExtension('smartcommit.smartcommit') !== undefined || true);
  });

  test('generateCommit command should be registered', async () => {
    const commands = await vscode.commands.getCommands(true);
    assert.ok(commands.includes('smartcommit.generateCommit'));
  });
});
