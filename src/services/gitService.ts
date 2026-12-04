import simpleGit, { SimpleGit } from 'simple-git';
import * as vscode from 'vscode';

export class GitService {
  private git: SimpleGit;

  constructor(workspaceRoot: string) {
    this.git = simpleGit(workspaceRoot);
  }

  async isGitRepository(): Promise<boolean> {
    return this.git.checkIsRepo();
  }

  async getStagedDiff(): Promise<string> {
    return this.git.diff(['--staged']);
  }

  async hasStagedChanges(): Promise<boolean> {
    const diff = await this.getStagedDiff();
    return diff.trim().length > 0;
  }

  static getWorkspaceRoot(): string | undefined {
    return vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
  }
}
