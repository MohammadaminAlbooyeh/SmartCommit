export interface AiProvider {
  generateCommitMessage(prompt: string): Promise<string>;
}

export interface AiProviderOptions {
  apiKey: string;
  model?: string;
}

/** Builds an Error that includes the provider's own explanation from the response body, if any. */
export async function apiError(name: string, response: Response): Promise<Error> {
  let detail = '';
  try {
    const body = await response.text();
    try {
      const json = JSON.parse(body) as { error?: { message?: string } | string; message?: string };
      detail = (typeof json.error === 'string' ? json.error : json.error?.message) ?? json.message ?? body;
    } catch {
      detail = body;
    }
  } catch {
    // Body unreadable; status alone will have to do.
  }
  const status = `${response.status} ${response.statusText}`.trim();
  return new Error(`${name} API error: ${status}${detail ? ` — ${detail.trim().slice(0, 300)}` : ''}`);
}

/** How long to wait for a provider before giving up. */
export const REQUEST_TIMEOUT_MS = 60_000;

/** fetch that gives up after REQUEST_TIMEOUT_MS with a readable error. */
export async function fetchWithTimeout(name: string, url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, { ...init, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  } catch (error) {
    if (error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')) {
      throw new Error(`${name} did not answer within ${REQUEST_TIMEOUT_MS / 1000} seconds. Check your connection or try another model.`);
    }
    throw error;
  }
}
