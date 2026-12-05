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

/**
 * Prompt for the commit panel: rewrite the user's draft (if any) into a good
 * commit message, using the staged diff (if any) as context.
 */
export function buildImprovePrompt(draft: string, diff: string, style: CommitStyle, customTemplate = ''): string {
  // A custom template replaces the style rules; the diff is added below, so its placeholder is dropped.
  const rules = customTemplate.trim()
    ? customTemplate.split(DIFF_PLACEHOLDER).join('(the staged diff is given below)').trim()
    : STYLE_INSTRUCTIONS[style] ?? STYLE_INSTRUCTIONS.conventional;
  const lines = ['You are an expert software engineer helping write a git commit message.', rules];
  if (draft.trim()) {
    lines.push(
      "Rewrite the user's draft into a clear, well-formed commit message.",
      "Keep the user's intent and any details they mention; fix wording, grammar and format.",
      'Write the message in English, even if the draft is in another language.',
      '',
      'Draft:',
      draft.trim()
    );
  } else {
    lines.push('Write a commit message for the staged changes below.');
  }
  if (diff.trim()) {
    lines.push(
      '',
      'Staged diff (use it to make the message accurate, but do not invent changes):',
      '```diff',
      diff,
      '```'
    );
  }
  lines.push('', 'Respond with only the commit message, no explanations or markdown formatting.');
  return lines.join('\n');
}

/** Prompt that turns the user's rough request, in any language, into a clear prompt for a coding agent. */
export function buildAgentPrompt(draft: string): string {
  return [
    'Rewrite the message below into a clear, well-written prompt for an AI coding agent working in the user\'s project.',
    "Keep the user's intent, tone and every detail they give. Do not add requirements, steps or assumptions they did not state.",
    'Fix wording, grammar and structure. Write it in English, even if the message is in another language.',
    'If the message is short or casual (for example a greeting or a quick question), keep the rewrite short and natural too.',
    '',
    'Message:',
    draft.trim(),
    '',
    'Respond with only the rewritten prompt, no explanations, quotes or markdown fences.',
  ].join('\n');
}
