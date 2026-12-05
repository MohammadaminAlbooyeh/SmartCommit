import * as assert from 'assert';
import { AnthropicProvider } from '../../src/services/providers/anthropicProvider';
import { OpenAiProvider } from '../../src/services/providers/openaiProvider';
import { GeminiProvider } from '../../src/services/providers/geminiProvider';
import { OllamaProvider } from '../../src/services/providers/ollamaProvider';

interface Captured {
  url: string;
  init: RequestInit;
}

const realFetch = globalThis.fetch;
let captured: Captured | undefined;

function mockFetch(body: unknown, status = 200): void {
  globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    captured = { url: String(url), init: init ?? {} };
    return new Response(JSON.stringify(body), { status, statusText: status === 200 ? 'OK' : 'Error' });
  }) as typeof fetch;
}

function sentBody(): any {
  return JSON.parse(String(captured?.init.body));
}

function sentHeaders(): Record<string, string> {
  return captured?.init.headers as Record<string, string>;
}

suite('providers', () => {
  teardown(() => {
    globalThis.fetch = realFetch;
    captured = undefined;
  });

  test('Anthropic: request shape and text extraction', async () => {
    mockFetch({ content: [{ type: 'text', text: ' feat: a ' }, { type: 'tool_use' }, { type: 'text', text: 'b' }] });
    const msg = await new AnthropicProvider({ apiKey: 'k', model: 'm' }).generateCommitMessage('p');
    assert.strictEqual(msg, 'feat: a b');
    assert.strictEqual(captured?.url, 'https://api.anthropic.com/v1/messages');
    assert.strictEqual(sentHeaders()['x-api-key'], 'k');
    assert.deepStrictEqual(sentBody().messages, [{ role: 'user', content: 'p' }]);
    assert.strictEqual(sentBody().model, 'm');
  });

  test('OpenAI: request shape and text extraction', async () => {
    mockFetch({ choices: [{ message: { content: ' fix: x\n' } }] });
    const msg = await new OpenAiProvider({ apiKey: 'k' }).generateCommitMessage('p');
    assert.strictEqual(msg, 'fix: x');
    assert.strictEqual(sentHeaders().Authorization, 'Bearer k');
    assert.strictEqual(sentBody().model, 'gpt-4o-mini');
  });

  test('Gemini: key goes in a header, not the URL', async () => {
    mockFetch({ candidates: [{ content: { parts: [{ text: 'docs: ' }, { text: 'y' }] } }] });
    const msg = await new GeminiProvider({ apiKey: 'secret' }).generateCommitMessage('p');
    assert.strictEqual(msg, 'docs: y');
    assert.ok(!captured?.url.includes('secret'));
    assert.strictEqual(sentHeaders()['x-goog-api-key'], 'secret');
    assert.ok(captured?.url.includes('/models/gemini-flash-latest:generateContent'));
  });

  test('Gemini: no candidates gives empty string', async () => {
    mockFetch({});
    assert.strictEqual(await new GeminiProvider({ apiKey: 'k' }).generateCommitMessage('p'), '');
  });

  test('Ollama: posts to /api/generate without streaming', async () => {
    mockFetch({ response: ' chore: z ' });
    const msg = await new OllamaProvider({ baseUrl: 'http://host:1/', model: 'qwen' }).generateCommitMessage('p');
    assert.strictEqual(msg, 'chore: z');
    assert.strictEqual(captured?.url, 'http://host:1/api/generate');
    assert.strictEqual(sentBody().stream, false);
    assert.strictEqual(sentBody().model, 'qwen');
  });

  test('Ollama: unreachable server gives a helpful error', async () => {
    globalThis.fetch = (async () => {
      throw new TypeError('fetch failed');
    }) as typeof fetch;
    await assert.rejects(
      new OllamaProvider({ baseUrl: 'http://localhost:11434' }).generateCommitMessage('p'),
      /Is it running/
    );
  });

  test('HTTP errors are reported with the status', async () => {
    mockFetch({}, 401);
    await assert.rejects(new AnthropicProvider({ apiKey: 'bad' }).generateCommitMessage('p'), /401/);
    await assert.rejects(new OpenAiProvider({ apiKey: 'bad' }).generateCommitMessage('p'), /401/);
  });

  test('HTTP errors include the provider\'s own explanation', async () => {
    mockFetch({ error: { message: 'API key not valid.' } }, 400);
    await assert.rejects(new GeminiProvider({ apiKey: 'bad' }).generateCommitMessage('p'), /400.*API key not valid\./);
  });

  test('requests carry a timeout signal', async () => {
    mockFetch({ candidates: [] });
    await new GeminiProvider({ apiKey: 'k' }).generateCommitMessage('p');
    assert.ok(captured?.init.signal instanceof AbortSignal);
  });
});

