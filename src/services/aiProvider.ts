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
