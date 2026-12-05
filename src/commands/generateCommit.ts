import * as vscode from 'vscode';
import { GitService } from '../services/gitService';
import { CommitStyle, getApiKey, getConfig } from '../services/configService';
import { buildCommitPrompt, cleanCommitMessage, truncateDiff } from '../utils/promptBuilder';
import { logError, logInfo } from '../utils/logger';
import { createProvider } from '../services/providerFactory';
import { pickRepository } from '../services/repositoryPicker';

export interface GenerateOptions {
  /** Overrides the configured commit style for this run. */
  style?: CommitStyle;
  /** The SourceControl passed by VS Code when the SCM title button is clicked. */
  scmArg?: unknown;
}

export async function generateCommitCommand(
  context: vscode.ExtensionContext,
  options: GenerateOptions = {}
): Promise<void> {
  const repo = await pickRepository(options.scmArg);
  const repoRoot = repo?.rootUri.fsPath ?? vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
  if (!repoRoot) {
    vscode.window.showErrorMessage('Prompt Ninja: No git repository or workspace folder open.');
    return;
  }

  const gitService = new GitService(repoRoot);

  if (!(await gitService.isGitRepository())) {
    vscode.window.showErrorMessage('Prompt Ninja: This workspace is not a git repository.');
    return;
  }

  if (!(await gitService.hasStagedChanges())) {
    vscode.window.showWarningMessage('Prompt Ninja: No staged changes found. Stage some changes first.');
    return;
  }

  const config = getConfig();
  const apiKey = await getApiKey(context, config.provider);

  if (apiKey === undefined) {
    vscode.window.showErrorMessage('Prompt Ninja: An API key is required to generate commit messages.');
    return;
  }

  await vscode.window.withProgress(
    {
      location: vscode.ProgressLocation.SourceControl,
      title: 'Prompt Ninja: Generating commit message...',
    },
    async () => {
      try {
        const rawDiff = await gitService.getStagedDiff(config.excludeFiles);
        const diff = truncateDiff(rawDiff, config.maxDiffChars);
        if (diff.length < rawDiff.length) {
          logInfo(`Diff truncated from ${rawDiff.length} to ${config.maxDiffChars} characters.`);
        }
        const prompt = buildCommitPrompt(diff, options.style ?? config.commitStyle, config.customTemplate);
        const provider = createProvider(config, apiKey);
        const message = cleanCommitMessage(await provider.generateCommitMessage(prompt));

        if (!message) {
          throw new Error('The provider returned an empty message.');
        }

        if (repo) {
          repo.inputBox.value = message;
        } else {
          await vscode.env.clipboard.writeText(message);
          vscode.window.showInformationMessage('Prompt Ninja: Message copied to clipboard.');
        }

        logInfo('Commit message generated successfully.');
      } catch (error) {
        logError('Failed to generate commit message', error);
        vscode.window.showErrorMessage(
          `Prompt Ninja: Failed to generate commit message. ${
            error instanceof Error ? error.message : String(error)
          }`
        );
      }
    }
  );
}

export async function regenerateCommitCommand(context: vscode.ExtensionContext, scmArg?: unknown): Promise<void> {
  const styles: { label: string; style: CommitStyle; detail: string }[] = [
    { label: 'Conventional', style: 'conventional', detail: 'type(scope): description' },
    { label: 'Concise', style: 'minimal', detail: 'One short line' },
    { label: 'Descriptive', style: 'descriptive', detail: 'Summary plus explanatory body' },
    { label: 'Formal', style: 'formal', detail: 'Precise, imperative, full sentences' },
  ];
  const pick = await vscode.window.showQuickPick(styles, { placeHolder: 'Prompt Ninja: Choose a style' });
  if (pick) {
    await generateCommitCommand(context, { style: pick.style, scmArg });
  }
}
