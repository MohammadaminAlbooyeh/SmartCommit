import type { CommitStyle } from '../services/configService';

export const STYLE_INSTRUCTIONS: Record<CommitStyle, string> = {
  conventional:
    'Follow the Conventional Commits format: "type(scope): description". ' +
    'Valid types include feat, fix, docs, style, refactor, perf, test, chore.',
  descriptive:
    'Write a short summary line (max 72 characters), a blank line, then a body explaining what changed and why.',
  minimal: 'Write a very short, single-line commit message (max 50 characters).',
  formal:
    'Write a formal, precise commit message in the imperative mood with a summary line (max 72 characters) ' +
    'and, if useful, a body of complete sentences.',
};

export const DIFF_PLACEHOLDER = '{{diff}}';

export function truncateDiff(diff: string, maxChars: number): string {
  if (diff.length <= maxChars) {
    return diff;
  }
  const cut = diff.lastIndexOf('\n', maxChars);
  const head = diff.slice(0, cut > 0 ? cut : maxChars);
  return `${head}\n... [diff truncated: ${diff.length - head.length} more characters omitted]`;
}

export function buildCommitPrompt(diff: string, style: CommitStyle, customTemplate = ''): string {
  if (customTemplate.trim()) {
    return customTemplate.includes(DIFF_PLACEHOLDER)
      ? customTemplate.split(DIFF_PLACEHOLDER).join(diff)
      : `${customTemplate}\n\nStaged diff:\n\`\`\`diff\n${diff}\n\`\`\``;
  }
  return [
    'You are an expert software engineer writing a git commit message.',
    STYLE_INSTRUCTIONS[style] ?? STYLE_INSTRUCTIONS.conventional,
    'Respond with only the commit message, no explanations or markdown formatting.',
    '',
    'Staged diff:',
    '```diff',
    diff,
    '```',
  ].join('\n');
}

/** Strips a surrounding markdown code fence that some models add despite instructions. */
export function cleanCommitMessage(raw: string): string {
  const fenced = raw.trim().match(/^```[\w-]*\n([\s\S]*?)\n```$/);
  return (fenced ? fenced[1] : raw).trim();
}
