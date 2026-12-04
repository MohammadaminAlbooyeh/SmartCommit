import * as vscode from 'vscode';
import { GitService } from '../services/gitService';
import { getApiKey, getConfig } from '../services/configService';
import { buildCommitPrompt } from '../utils/promptBuilder';
import { logError, logInfo } from '../utils/logger';
import { AiProvider } from '../services/aiProvider';
import { OpenAiProvider } from '../services/providers/openaiProvider';
import { AnthropicProvider } from '../services/providers/anthropicProvider';
import { GeminiProvider } from '../services/providers/geminiProvider';

function createProvider(providerName: string, apiKey: string, model?: string): AiProvider {
  switch (providerName) {
    case 'openai':
      return new OpenAiProvider({ apiKey, model });
    case 'gemini':
      return new GeminiProvider({ apiKey, model });
    case 'anthropic':
    default:
      return new AnthropicProvider({ apiKey, model });
  }
}

export async function generateCommitCommand(context: vscode.ExtensionContext): Promise<void> {
  const workspaceRoot = GitService.getWorkspaceRoot();
  if (!workspaceRoot) {
    vscode.window.showErrorMessage('SmartCommit: No workspace folder open.');
    return;
  }

  const gitService = new GitService(workspaceRoot);

  if (!(await gitService.isGitRepository())) {
    vscode.window.showErrorMessage('SmartCommit: This workspace is not a git repository.');
    return;
  }

  if (!(await gitService.hasStagedChanges())) {
    vscode.window.showWarningMessage('SmartCommit: No staged changes found. Stage some changes first.');
    return;
  }

  const config = getConfig();
  const apiKey = await getApiKey(context, config.provider);

  if (!apiKey) {
    vscode.window.showErrorMessage('SmartCommit: An API key is required to generate commit messages.');
    return;
  }

  await vscode.window.withProgress(
    {
      location: vscode.ProgressLocation.SourceControl,
      title: 'SmartCommit: Generating commit message...',
    },
    async () => {
      try {
        const diff = await gitService.getStagedDiff();
        const prompt = buildCommitPrompt(diff, config.commitStyle);
        const provider = createProvider(config.provider, apiKey, config.model);
        const message = await provider.generateCommitMessage(prompt);

        const gitExtension = vscode.extensions.getExtension('vscode.git');
        const gitApi = gitExtension?.exports?.getAPI(1);
        const repo = gitApi?.repositories?.[0];

        if (repo) {
          repo.inputBox.value = message;
        } else {
          await vscode.env.clipboard.writeText(message);
          vscode.window.showInformationMessage('SmartCommit: Message copied to clipboard.');
        }

        logInfo('Commit message generated successfully.');
      } catch (error) {
        logError('Failed to generate commit message', error);
        vscode.window.showErrorMessage(
          `SmartCommit: Failed to generate commit message. ${
            error instanceof Error ? error.message : String(error)
          }`
        );
      }
    }
  );
}
