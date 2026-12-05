import * as assert from 'assert';
import * as vscode from 'vscode';

suite('SmartCommit Extension Test Suite', () => {
  test('Extension is installed and activates', async () => {
    const ext = vscode.extensions.getExtension('smartcommit.smartcommit');
    assert.ok(ext, 'extension smartcommit.smartcommit not found');
    await ext.activate();
    assert.strictEqual(ext.isActive, true);
  });

  test('All commands are registered', async () => {
    const commands = await vscode.commands.getCommands(true);
    for (const id of [
      'smartcommit.generateCommit',
      'smartcommit.regenerateCommit',
      'smartcommit.setApiKey',
      'smartcommit.clearApiKey',
      'smartcommit.openPanel',
    ]) {
      assert.ok(commands.includes(id), `${id} is not registered`);
    }
  });

  test('Commit panel opens without errors', async () => {
    await vscode.commands.executeCommand('smartcommit.openPanel');
  });
});
