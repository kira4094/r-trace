# r-trace

**Persistent memory for Reasonix** — session-level capture, keyword + AI search, Web UI.

r-trace is the **Reasonix-native** companion to [cc-trace](https://github.com/kira4094/cc-trace). It adapts cc-trace's proven memory pipeline to Reasonix v2+ on Windows, storing data in the shared `~/.claude-memory/` directory so both tools see the same memory.

## Features

- **Session capture** — records user prompts, tool uses, and assistant replies to per-session JSONL files via Reasonix hooks
- **Web UI** — browse past sessions and memory at `http://localhost:13779`
- **Keyword + AI search** — `/r-trace:trace-search`
- **Memory injection** — recent memory snapshot is injected as one-shot context at session start
- **AI summarization** — per-session summaries via DeepSeek API (reads Reasonix `config.toml` automatically)
- **Skill pattern analysis** — cross-session analysis promotes repeated patterns to skills

## Requirements

- Reasonix v2+ (hook events: `SessionStart`, `UserPromptSubmit`, `PostToolUse`, `Stop`, `SessionEnd`)
- Node.js 18+
- Windows (uses `netstat`/`taskkill` in server-launcher)

## Install

```bash
reasonix plugin install kira4094/r-trace
```

Then restart Reasonix Desktop. The HTTP server starts on the first message of a session.

## Usage

| Command | Description |
|---------|-------------|
| `/r-trace:trace` | Open the Web UI in your browser |
| `/r-trace:trace-status` | Show server status |
| `/r-trace:trace-search` | Search past memory |
| `/r-trace:trace-restart` | Restart the HTTP server |

Data is stored in `~/.claude-memory/` (shared with cc-trace).

## How it works

```
Reasonix session start → SessionStart hook
  → server-launcher.cjs (start HTTP server)
  → inject.cjs (inject memory snapshot as stdout context)
User message            → UserPromptSubmit hook → capture.cjs (record user_message)
Tool use               → PostToolUse hook      → capture.cjs (record tool_use)
Turn end               → Stop hook             → capture.cjs (record assistant_message)
                                                 → summarize.cjs (AI summary via config.toml)
Session close          → SessionEnd hook       → analyze.cjs (pattern analysis)
```

LLM configuration is read from Reasonix `config.toml` (`default_model` + provider `api_key_env`), falling back to Claude Code `settings.json` and environment variables — no extra config needed.

## Differences from cc-trace

- No `Setup` event (Reasonix has none) — server starts on `SessionStart`
- No statusline registration (Reasonix has no statusline concept)
- Hooks declared in `reasonix-plugin.json` (native manifest), not `hooks/hooks.json`
- Timeouts in milliseconds (native manifest unit)

## License

MIT
