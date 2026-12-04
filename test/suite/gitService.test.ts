import * as assert from 'assert';
import { GitService } from '../../src/services/gitService';

suite('GitService Test Suite', () => {
  test('isGitRepository returns a boolean', async () => {
    const root = process.cwd();
    const gitService = new GitService(root);
    const result = await gitService.isGitRepository();
    assert.strictEqual(typeof result, 'boolean');
  });
});
