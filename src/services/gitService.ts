import simpleGit, { SimpleGit } from 'simple-git';

export function excludePathspecs(patterns: string[]): string[] {
  return patterns.filter((p) => p.trim()).map((p) => `:(exclude,glob)**/${p.trim()}`);
}

export class GitService {
  private git: SimpleGit;

  constructor(repoRoot: string) {
    this.git = simpleGit(repoRoot);
  }

  async isGitRepository(): Promise<boolean> {
    return this.git.checkIsRepo();
  }

  async hasStagedChanges(): Promise<boolean> {
    const names = await this.git.diff(['--staged', '--name-only']);
    return names.trim().length > 0;
  }

  /**
   * Staged diff without the excluded files. If every staged file is excluded,
   * returns a --stat summary so the model still knows what changed.
   */
  async getStagedDiff(excludePatterns: string[] = []): Promise<string> {
    const diff = await this.git.diff(['--staged', '--', '.', ...excludePathspecs(excludePatterns)]);
    if (diff.trim()) {
      return diff;
    }
    return this.git.diff(['--staged', '--stat']);
  }
}
