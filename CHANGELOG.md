# Changelog

All notable changes to the "Prompt Ninja" extension will be documented in this file.

## [0.2.1] - 2026-12-06

### Added

- Voice input: record speech in the panel and transcribe it with Gemini or OpenAI, in the spoken language and script.
- A Copy button for the result.
- Fonts that draw Persian text well.

## [0.2.0] - 2026-12-05

### Changed

- Renamed to Prompt Ninja (extension id `noxora.prompt-ninja`); settings keep their `smartcommit.*` names.
- Sending to an open Claude Code session pastes into its input, because Claude Code ignores a prompt for an open session.

### Added

- Each send to an agent is logged in the Prompt Ninja output channel.

## [0.1.0] - 2026-12-05

### Added

- Prompt for agent mode (the default): rewrites a request in any language into a clear prompt for a coding agent.
- Send to: hands the prompt to an installed agent. Claude Code, Copilot Chat and opencode receive it in their input; Codex, Cline, Kilo Code, Roo Code, Continue, Gemini Code Assist, Amazon Q, Augment, Qodo Gen, Zencoder, Cody, Windsurf, Tabnine, Blackbox, Antigravity and CodeGeeX get it on the clipboard with their chat opened.
- Settings page in the panel for the model, the API key and the model name.
- Faded notes in the model list for free models and models that need a key.
- Commit & Push button, which sets the upstream on a branch's first push.
- The panel uses `smartcommit.customTemplate` in place of the style when it is set.

### Fixed

- Provider errors now include the provider's own explanation, not only the HTTP status.
- An API key typed into the model name field is refused when saving and ignored in settings.
- The panel no longer waits on a hidden API key prompt; it reports the missing key instead.
- Provider requests time out after 60 seconds.

## [0.0.1] - Unreleased

### Added

- Initial project scaffold.
- SCM title bar button to generate a commit message from staged changes.
- Support for OpenAI, Anthropic, Gemini, and Ollama providers.
- Conventional, descriptive, and minimal commit message styles.
