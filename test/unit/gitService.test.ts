import * as assert from 'assert';
import { execFileSync } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { GitService } from '../../src/services/gitService';

suite('GitService', () => {
  let dir: string;
  const git = (...args: string[]) => execFileSync('git', args, { cwd: dir });
  const write = (file: string, text: string) => {
    fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    fs.writeFileSync(path.join(dir, file), text);
  };

  setup(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'smartcommit-'));
    git('init', '-q');
    git('config', 'user.email', 'test@example.com');
    git('config', 'user.name', 'Test');
  });

  teardown(() => fs.rmSync(dir, { recursive: true, force: true }));

  test('detects a repository', async () => {
    assert.strictEqual(await new GitService(dir).isGitRepository(), true);
  });

  test('no staged changes in a fresh repo', async () => {
    write('a.txt', 'x');
    assert.strictEqual(await new GitService(dir).hasStagedChanges(), false);
  });

  test('staged diff excludes lockfiles at any depth', async () => {
    write('src/app.ts', 'console.log(1);\n');
    write('package-lock.json', '{}\n');
    write('sub/package-lock.json', '{}\n');
    git('add', '.');
    const service = new GitService(dir);
    assert.strictEqual(await service.hasStagedChanges(), true);
    const diff = await service.getStagedDiff(['package-lock.json']);
    assert.ok(diff.includes('src/app.ts'));
    assert.ok(!diff.includes('package-lock.json'));
  });

  test('falls back to a stat summary when everything is excluded', async () => {
    write('yarn.lock', 'lock\n');
    git('add', '.');
    const diff = await new GitService(dir).getStagedDiff(['yarn.lock']);
    assert.ok(diff.includes('yarn.lock'));
    assert.ok(!diff.includes('+lock'));
  });
});
