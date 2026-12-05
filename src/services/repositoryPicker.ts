import * as vscode from 'vscode';

/** Minimal subset of the built-in git extension API that we use. */
export interface GitRepository {
  rootUri: vscode.Uri;
  inputBox: { value: string };
  commit(message: string): Promise<void>;
  push(remoteName?: string, branchName?: string, setUpstream?: boolean): Promise<void>;
  state: {
    indexChanges: unknown[];
    HEAD?: { name?: string; upstream?: { remote: string; name: string } };
    remotes: { name: string }[];
    onDidChange: vscode.Event<void>;
  };
}

export interface GitApi {
  repositories: GitRepository[];
  onDidOpenRepository: vscode.Event<GitRepository>;
  getRepository(uri: vscode.Uri): GitRepository | null;
}

export function getGitApi(): GitApi | undefined {
  const ext = vscode.extensions.getExtension('vscode.git');
  if (!ext?.isActive) {
    return undefined;
  }
  return ext.exports?.getAPI?.(1);
}

/**
 * Picks the repository to work on: the one whose SCM title button was clicked,
 * the only one open, the one containing the active editor, or the user's choice.
 */
export async function pickRepository(arg?: unknown): Promise<GitRepository | undefined> {
  const api = getGitApi();
  if (!api || api.repositories.length === 0) {
    return undefined;
  }

  const rootUri = (arg as { rootUri?: vscode.Uri } | undefined)?.rootUri;
  if (rootUri) {
    const repo = api.getRepository(rootUri);
    if (repo) {
      return repo;
    }
  }

  if (api.repositories.length === 1) {
    return api.repositories[0];
  }

  const activeUri = vscode.window.activeTextEditor?.document.uri;
  if (activeUri) {
    const repo = api.getRepository(activeUri);
    if (repo) {
      return repo;
    }
  }

  const choice = await vscode.window.showQuickPick(
    api.repositories.map((repo) => ({
      label: vscode.workspace.asRelativePath(repo.rootUri, true) || repo.rootUri.fsPath,
      description: repo.rootUri.fsPath,
      repo,
    })),
    { placeHolder: 'Prompt Ninja: Choose a repository' }
  );
  return choice?.repo;
}
