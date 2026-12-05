import * as assert from 'assert';
import { buildAgentPrompt, buildCommitPrompt, buildImprovePrompt, cleanCommitMessage, truncateDiff } from '../../src/utils/promptBuilder';

suite('promptBuilder', () => {
  const diff = 'diff --git a/x b/x\n+hello';

  test('includes the diff and style instructions', () => {
    const prompt = buildCommitPrompt(diff, 'conventional');
    assert.ok(prompt.includes(diff));
    assert.ok(prompt.includes('Conventional Commits'));
  });

  test('each style gives a different prompt', () => {
    const prompts = new Set(
      (['conventional', 'descriptive', 'minimal', 'formal'] as const).map((s) => buildCommitPrompt(diff, s))
    );
    assert.strictEqual(prompts.size, 4);
  });

  test('custom template replaces every {{diff}}', () => {
    assert.strictEqual(buildCommitPrompt(diff, 'minimal', 'A {{diff}} B {{diff}}'), `A ${diff} B ${diff}`);
  });

  test('custom template without placeholder gets the diff appended', () => {
    const prompt = buildCommitPrompt(diff, 'minimal', 'Write in German.');
    assert.ok(prompt.startsWith('Write in German.'));
    assert.ok(prompt.includes(diff));
  });

  test('blank custom template is ignored', () => {
    assert.strictEqual(buildCommitPrompt(diff, 'minimal', '   '), buildCommitPrompt(diff, 'minimal'));
  });

  test('truncateDiff leaves short diffs alone', () => {
    assert.strictEqual(truncateDiff(diff, 1000), diff);
  });

  test('truncateDiff cuts on a line boundary and marks it', () => {
    const long = Array.from({ length: 100 }, (_, i) => `line ${i}`).join('\n');
    const out = truncateDiff(long, 50);
    assert.ok(out.includes('[diff truncated'));
    assert.ok(out.split('\n...')[0].length <= 50);
    assert.ok(out.split('\n').slice(0, -1).every((l) => /^line \d+$/.test(l)));
  });

  test('cleanCommitMessage strips a code fence', () => {
    assert.strictEqual(cleanCommitMessage('```text\nfeat: x\n```'), 'feat: x');
    assert.strictEqual(cleanCommitMessage('  fix: y \n'), 'fix: y');
  });

  test('improve prompt includes the draft and the diff', () => {
    const prompt = buildImprovePrompt('fixed the login bug', diff, 'conventional');
    assert.ok(prompt.includes('fixed the login bug'));
    assert.ok(prompt.includes(diff));
    assert.ok(prompt.includes('Rewrite'));
  });

  test('improve prompt without a draft writes from the diff', () => {
    const prompt = buildImprovePrompt('  ', diff, 'minimal');
    assert.ok(!prompt.includes('Draft:'));
    assert.ok(prompt.includes(diff));
  });

  test('improve prompt without a diff still rewrites the draft', () => {
    const prompt = buildImprovePrompt('باگ لاگین رو درست کردم', '', 'formal');
    assert.ok(prompt.includes('باگ لاگین رو درست کردم'));
    assert.ok(!prompt.includes('```diff'));
    assert.ok(prompt.includes('in English'));
  });

  test('improve prompt uses a custom template instead of the style', () => {
    const prompt = buildImprovePrompt('fixed login', diff, 'conventional', 'Use gitmoji. Diff: {{diff}}');
    assert.ok(prompt.includes('Use gitmoji.'));
    assert.ok(!prompt.includes('Conventional Commits'));
    assert.ok(!prompt.includes('{{diff}}'));
    assert.ok(prompt.includes(diff));
  });

  test('improve prompt ignores a blank custom template', () => {
    assert.ok(buildImprovePrompt('fixed login', diff, 'conventional', '  ').includes('Conventional Commits'));
  });

  test('agent prompt keeps the request and asks for only the rewrite', () => {
    const prompt = buildAgentPrompt('  salam, khobi?  ');
    assert.ok(prompt.includes('\nsalam, khobi?\n'));
    assert.ok(/only the rewritten prompt/.test(prompt));
    assert.ok(/Do not add requirements/.test(prompt));
  });
});
