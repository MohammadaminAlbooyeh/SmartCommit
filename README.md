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
- `smartcommit.apiKey`: Your API key for the selected provider.
- `smartcommit.commitStyle`: Message style (`conventional`, `descriptive`, `minimal`).
- `smartcommit.model`: Specific model name (e.g. `gpt-4o-mini`, `claude-sonnet`).

## Privacy

SmartCommit does not collect, store, or transmit your code to any server other than the AI provider you explicitly configure. API keys are stored securely using VS Code's SecretStorage API.

## License

MIT
