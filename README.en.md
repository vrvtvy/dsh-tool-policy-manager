# Tool Policy Manager (`dsh-tool-policy-manager`)

This plugin lets [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) (DSH) inject tools for the model on demand to save tokens. Each tool has four states: Always-on, On-demand (lazy-loaded), Off, and Blacklist, configured per preset.

For tools injected by unruly plugins (plugins that are useful in themselves, but inject unrelated tools and cannot be turned off in the plugin's own settings page), just pull them into the global blacklist so they are never injected in any preset again.

- npm package: `dsh-tool-policy-manager`
- 中文说明：[README.md](README.md)
- License: [MIT](LICENSE)

## Modes

Each tool belongs to one state per preset, independent across presets:

| Mode | What the model gets | Best for |
| --- | --- | --- |
| **Always-on** (default) | Full description and parameter schema on every turn, directly callable | High-frequency tools |
| **On-demand** (lazy-loaded) | Hidden from the tool list; listed by plugin in `load_tools` with a short summary. The model calls `load_tools({ names: [...] })` to load full schemas, then calls the tool normally | Occasional tools with large schemas |
| **Off** | Hidden and blocked in this preset only | Tools a preset never needs |
| **Global blacklist** | Blocked across all presets and sessions, highest priority | Tools you never want any preset to use |

Priority order: **Global blacklist > Preset Off > On-demand > Always-on**. `run_code` (PTC entry) is reserved by the framework and never masked by policy.

## How `load_tools` works

1. Only the tool name and a short summary appear in `load_tools`'s description, grouped by plugin package (summaries use complete first sentences with word/clause-boundary truncation and short-lead enrichment — no hard mid-word cuts).
2. Calling `load_tools({ names: ["tool_name"] })` returns the full tool description and parameter JSON Schema directly and immediately lifts the per-session restriction, so the tool appears in the next model step's native tool list.
3. Calling an unloaded on-demand tool directly is intercepted by a guard with clear instructions to call `load_tools` first. Passing always-on or already-loaded names gets a clear "just call it" reply instead of redundant schema dumps.
4. Unlocked tools stay unlocked for the rest of that session — restored automatically on resume/fork/restart and kept across context compaction by folding existing `tool/call` and `tool/result` session log events (no custom session events written).
5. Matching `tool:*` / `mcp:*` system prompt guidance sections are masked only inside that Agent's scope while tools are off/folded and restored automatically when loaded.

## Screenshots

- **Sticky save bar and collapsible guide**: understand the four modes in 30 seconds.

  ![Sticky save bar and guide](docs/assets/01-overview-guide.png)

- **Preset selector and clickable stat cards**: click a card to filter and scroll to matching tools.

  ![Preset selector and stat cards](docs/assets/02-preset-stats.png)

- **Tool list grouped by plugin package**: localized plugin names and descriptions, per-tool and per-package token estimates, package enablement badges and bulk actions.

  ![Tool list by plugin package](docs/assets/03-plugin-categories.png)

## Installation

From npm:

```sh
dsh plugin add dsh-tool-policy-manager
```

pnpm may ignore releases younger than 24 hours; pin the version when trying a brand-new release immediately:

```sh
dsh plugin add dsh-tool-policy-manager@0.1.13
```

From GitHub Release: download `dsh-tool-policy-manager-<version>.tgz` from the release assets and install it via `dsh plugin add <path-to-tgz>`.

## Usage

1. Open **Settings → Tool Policy** (or **Plugins → package details → Config**).
2. Pick a preset tab and manage tools via row dropdowns (**Always-on / On-demand / Off**), **Blacklist** buttons, or package-level bulk buttons. Click stat cards to filter and scroll straight to the list. The collapsible usage guide remembers whether you collapsed it, even across DSH restarts.
3. Click **Save & Apply** in the sticky bar. Changes apply immediately to current and future sessions and persist to the profile (`cordis.patch.yml`) without restarting DSH.
4. The **Saved / Unsaved changes** badge reflects local draft vs local saved config only — nothing is synced remotely.

## Internationalization

- UI follows **Settings → General → Language**: full Chinese and English dictionaries; other locales fall back to English through DSH's locale fallback chain.
- In Chinese mode, plugin package titles/descriptions prefer each plugin's own localized `locale/zh.json` metadata and Chinese descriptions when available.

## Design

- No `ToolsService.prototype` monkey-patching, no `system-prompt/assemble` interception, no probe sessions.
- Scoped per-Agent via `agent.ctx.tools.restrict`, `agent.ctx.tools.guard`, and `agent.ctx.systemPrompt.section`.
- Zero external runtime dependencies and no install build scripts.

## Development

```sh
npm test
npm pack --dry-run
```

See [RELEASING.md](RELEASING.md) and [CHANGELOG.md](CHANGELOG.md).

## License

[MIT](LICENSE) © vrvtvy
