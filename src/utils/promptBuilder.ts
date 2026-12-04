import { CommitStyle } from '../services/configService';

const STYLE_INSTRUCTIONS: Record<CommitStyle, string> = {
  conventional:
    'Follow the Conventional Commits format: "type(scope): description". ' +
    'Valid types include feat, fix, docs, style, refactor, perf, test, chore.',
  descriptive: 'Write a clear, descriptive commit message explaining what changed and why.',
  minimal: 'Write a very short, single-line commit message (max 50 characters).',
};

export function buildCommitPrompt(diff: string, style: CommitStyle): string {
  return [
    'You are an expert software engineer writing a git commit message.',
    STYLE_INSTRUCTIONS[style],
    'Respond with only the commit message, no explanations or markdown formatting.',
    '',
    'Staged diff:',
    '```diff',
    diff,
    '```',
  ].join('\n');
}
