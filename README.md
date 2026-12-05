# Commit Ninja

**AI-powered commit messages, generated instantly from your staged changes.**

Stop writing "fix stuff" or "update" as your commit message. SmartCommit analyzes your staged git diff and generates a clear, conventional commit message in one click — directly inside VS Code's Source Control panel.

## Features

- ⚡ **One-click generation** — Click the sparkle icon next to your commit box and get a ready-to-use message.
- 🔌 **Multi-provider support** — Use OpenAI, Anthropic (Claude), Google Gemini, or a local Ollama model. Bring your own API key.
- 📐 **Conventional Commits format** — Messages follow the `type(scope): description` standard out of the box, with support for custom templates.
- ✏️ **Editable before commit** — Nothing is committed automatically. Review and tweak the suggestion before confirming.
- 🎨 **Multiple tone options** — Regenerate with a different style: concise, descriptive, or formal.
- 🤖 **Prompts for your agent** — Rewrite a rough request into a clear prompt and send it to Claude Code, Copilot Chat, opencode, Codex, Cline and more.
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
- `smartcommit.model`: Specific model name (e.g. `gpt-4o-mini`, `claude-sonnet-5-5`, `llama3.1`). An API key typed here by mistake is ignored.
- `smartcommit.commitStyle`: Message style (`conventional`, `descriptive`, `minimal`, `formal`).
- `smartcommit.customTemplate`: Your own prompt; `{{diff}}` marks where the staged diff goes.
- `smartcommit.maxDiffChars`: Largest diff sent to the provider (default 15000 characters); longer diffs are truncated.
- `smartcommit.excludeFiles`: Glob patterns left out of the diff (lockfiles, minified files and source maps by default).
- `smartcommit.ollamaUrl`: Address of your local Ollama server (default `http://localhost:11434`).

## Commit Panel

The **Commit Ninja** panel (robot icon in the Activity Bar on the left) has two modes, chosen at the top.

### Prompt for agent (default)

1. Write what you want from your AI coding agent, in your own words and in any language.
2. Click **Improve ✨** (or press Cmd/Ctrl+Enter). The model rewrites it as a clear English prompt, keeping your intent without adding anything.
3. Pick an agent in the **Send to** list and click **Send**. Only agents installed in VS Code are listed:

| Agent | How the prompt arrives |
|---|---|
| Claude Code | Pasted into the input of the open session (a new session gets it filled in) |
| Copilot Chat | In the chat input |
| opencode | Typed into its terminal (it is opened first if needed) |
| Codex, Cline, Kilo Code, Roo Code, Continue, Gemini Code Assist, Amazon Q, Augment, Qodo Gen, Zencoder, Cody, Windsurf, Tabnine, Blackbox, Antigravity, CodeGeeX | Copied, and the agent's chat is opened: paste with Cmd/Ctrl+V |

Nothing is sent to the agent until you press Enter in it.

### Commit message

1. Stage your changes, then describe them in your own words, in any language. Leave it empty to write a message from the staged diff alone.
2. Pick a style: **Conventional**, **Concise**, **Descriptive** or **Formal**. When `smartcommit.customTemplate` is set, it is used instead.
3. Click **Improve ✨**. The model sees your draft and the staged diff.
4. Edit the result if you like, then click **Commit & Push**, **Commit**, **Send to commit box**, or send it to an agent.

### Settings

Click **⚙** (or the model label under your message) to open the settings page:

- **Model**: any chat model in VS Code (such as GitHub Copilot, which needs no key) or one of SmartCommit's providers. Each entry shows, faded, whether it is free and whether it needs a key.
- **API key**: for Gemini, Anthropic and OpenAI. Stored in VS Code's secure storage, never in settings.
- **Model name**: leave empty for the provider's default, or pick one of the suggestions.

Gemini has a free tier: get a key at [aistudio.google.com/apikey](https://aistudio.google.com/apikey). A Claude Pro subscription does not include API access; Anthropic keys come from [console.anthropic.com](https://console.anthropic.com).

## Commands

- **SmartCommit: Generate Commit Message**: also the sparkle button in the Source Control panel.
- **SmartCommit: Regenerate with Different Style**: pick conventional, concise, descriptive or formal.
- **SmartCommit: Open Commit Panel**: shows the panel.
- **SmartCommit: Set API Key** / **Clear API Key**: manage keys in VS Code's secure storage.

## Privacy

SmartCommit does not collect, store, or transmit your code to any server other than the AI provider you explicitly configure. API keys are stored securely using VS Code's SecretStorage API.

## License

MIT
