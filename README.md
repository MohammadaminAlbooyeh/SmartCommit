# SmartCommit

**AI-powered commit messages, generated instantly from your staged changes.**

Stop writing "fix stuff" or "update" as your commit message. SmartCommit analyzes your staged git diff and generates a clear, conventional commit message in one click — directly inside VS Code's Source Control panel.

## Features

- ⚡ **One-click generation** — Click the sparkle icon next to your commit box and get a ready-to-use message.
- 🔌 **Multi-provider support** — Use OpenAI, Anthropic (Claude), Google Gemini, or a local Ollama model. Bring your own API key.
- 📐 **Conventional Commits format** — Messages follow the `type(scope): description` standard out of the box, with support for custom templates.
- ✏️ **Editable before commit** — Nothing is committed automatically. Review and tweak the suggestion before confirming.
- 🎨 **Multiple tone options** — Regenerate with a different style: concise, descriptive, or formal.
- 🔒 **Privacy-first** — Your diff is sent only to the provider you choose, never stored by SmartCommit.

## How It Works

1. Stage your changes as usual (`git add`).
2. Click the SmartCommit icon in the Source Control panel.
3. SmartCommit reads your staged diff and sends it to your selected AI provider.
4. A suggested commit message appears in the input box — edit if needed, then commit.

## Requirements

- Git must be installed and the workspace must be a git repository.
- An API key for at least one supported provider (OpenAI, Anthropic, or Gemini), or a local Ollama instance.

## Extension Settings

This extension contributes the following settings:

- `smartcommit.provider`: AI provider to use (`openai`, `anthropic`, `gemini`, `ollama`).
- `smartcommit.model`: Specific model name (e.g. `gpt-4o-mini`, `claude-sonnet-5-5`, `llama3.1`).
- `smartcommit.commitStyle`: Message style (`conventional`, `descriptive`, `minimal`, `formal`).
- `smartcommit.customTemplate`: Your own prompt; `{{diff}}` marks where the staged diff goes.
- `smartcommit.maxDiffChars`: Largest diff sent to the provider (default 15000 characters); longer diffs are truncated.
- `smartcommit.excludeFiles`: Glob patterns left out of the diff (lockfiles, minified files and source maps by default).
- `smartcommit.ollamaUrl`: Address of your local Ollama server (default `http://localhost:11434`).

## Commit Panel

The **SmartCommit** panel (robot icon in the Activity Bar on the left) lets you write the message yourself and have an AI improve it:

1. Write your commit message in your own words, in any language. Leave it empty to write one from the staged diff.
2. Pick a model: any chat model available in VS Code (such as GitHub Copilot), or the provider from SmartCommit's settings.
3. Click **Improve ✨** (or press Cmd/Ctrl+Enter). The model sees your draft and the staged diff, and the improved message streams into the panel.
4. Edit it if you like, then click **Commit**, or **Send to commit box**.

## Commands

- **SmartCommit: Generate Commit Message**: also the sparkle button in the Source Control panel.
- **SmartCommit: Regenerate with Different Style**: pick conventional, concise, descriptive or formal.
- **SmartCommit: Open Commit Panel**: shows the panel.
- **SmartCommit: Set API Key** / **Clear API Key**: manage keys in VS Code's secure storage.

## Privacy

SmartCommit does not collect, store, or transmit your code to any server other than the AI provider you explicitly configure. API keys are stored securely using VS Code's SecretStorage API.

## License

MIT
