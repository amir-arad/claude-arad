---
date: 2026-12-26
related: [leon-design.md, cross-harness-plugins.md]
synthesized_from:
  date: 2026-12-26
  topic: "Fresh chats of Claude Code 2.1.327 on Windows, terminal and desktop app, and of a hosted pod, before and after each settings change"
  tool: claude-code
---

# What Claude Code loads into the context, and what turns it off

Evidence for the [Leon](leon-design.md) skill. **Tested** means that a fresh chat was compared with and without
the setting. **Docs** means read on code.claude.com, not tried. Single measurements, on an account
with 11 claude.ai connectors and about 25 plugins, so other setups will give other numbers.

## Measurements

| Fresh chat | Tokens |
|---|---|
| Terminal, nothing trimmed | 65.5K: 198 tools, 13 servers, 105 skills |
| Connectors, plugins and skills cut | 49-53K: 54 tools, 2 servers, 24 skills |
| The same, and `Workflow` denied | 44K, from 52K in the same round |
| The same, and 18 tool names denied | 25K, later 21K |
| Clean-room flags, six tools | 16K |
| Desktop app, nothing trimmed | about 74K |
| Desktop app, connectors, plugins and skills cut | about 79K: skills 96 to 52, MCP tools unchanged |
| Hosted pod: nothing, `settings.json`, both files | 48K, 42K, 32K |

Repeated terminal runs differed by a few tokens. Runs of different rounds differed by up to 4K, because servers
connect at different speeds. Compare only runs of one round.

## Settings

| Setting | Finding | Basis |
|---|---|---|
| `permissions.deny` with a bare tool name | Removes the tool from the context. `mcp__<server>` removes all tools of a server | Tested in the terminal |
| `deniedMcpServers` in project settings | Blocks connectors by the name `claude.ai <Name>`, and local servers. Prints "blocked by enterprise policy" | Tested in the terminal. In the app only the local server went away |
| `disableClaudeAiConnectors` | Removes all connectors | Tested in a pod and in the terminal |
| `enabledPlugins: {"x": false}` | Removes the plugin. Account plugins are `x@synced`. A plugin installed both ways needs both names. In the app, account plugins still load | Tested |
| `skillOverrides: {"x": "off"}` | Hides own and account skills, by the name without a prefix. No effect on plugin skills. In the app, no effect on account skills | Tested |
| `permissions.deny: ["Skill(plugin:skill)"]` | Does not hide the skill | Tested with a plugin passed by `--plugin-dir` |
| `disableBundledSkills` | Hides bundled skills, except `plugin-authoring`, `design` and `doctor`. The first needs `skillOverrides`. Takes `loop` and `schedule` too, and `skillOverrides: {"loop": "on"}` does not bring them back | Tested |
| `skillOverrides` on bundled skills | Hides them one by one, `loop` and `schedule` stay | Tested in the terminal |
| `syncClaudeAiSkills`, `syncClaudeAiPlugins` | Work from a project's `settings.local.json`, ignored in `settings.json` | Ignored: docs. Working: tested in a pod |
| `autoMemoryEnabled: false` | Turns auto memory off | Tested in a pod |
| `autoCompactWindow`, `autoCompactEnabled` | Project values win over user values. A chat with a 100K window compacted at its next message. The app showed the 200K window and a 33K buffer | Tested |
| `--settings <file>` | Adds to the project's settings | Tested |
| `--bare` | "Not logged in" with a subscription login | Tested |
| `CLAUDE_CONFIG_DIR` | Cannot be set from project settings | Docs |
| `IS_DEMO=1` | Does not remove the account's e-mail address from the context | Tested |

**Deferred tools** are in the context by name only, together with their server's instructions. Ten connectors
cost about 9K tokens in the terminal; denying their tools as well as leaving them connected saved 6K of it.

**The desktop app** adds its own servers (browser, artifacts, sessions), the account's connectors, under
their IDs, and the account's plugins. Of 34 MCP tools loaded up front there, 29 were the app's own.

## Cost of a long chat

One chat of 494 steps, average context about 400K-550K: 69% of its cost was re-reading history and 24% writing
the cache, 15 points of that in five full rewrites after an idle hour. 64% was triggered by background
notifications, but the ones that led to no action were only 13%: the cost is in the size of the context
at each step, more than in the number of steps.

## Compaction hooks

- What a `PreCompact` hook prints becomes instructions for the summary, up to 10,000 characters (docs; tested).
- Asked only to "write the summary as a carryout", Haiku kept the default sections and added the carryout below.
  Naming the sections to leave out made Haiku and Opus write the carryout alone.
- `PostCompact` gets the finished text in `compact_summary` (tested).
- Both ran in `claude -p`, for `/compact` and for automatic compaction. Not seen yet in the desktop app.

## What `leon.mjs` reads in the logs

`~/.claude/projects/<folder>/**/*.jsonl`, where the folder is the project path with every character that is not a letter
or digit replaced by `-`. Undocumented format, so it may change.

| Field | Used for |
|---|---|
| `message.id`, `message.usage` | One step. The same ID is repeated per content block and in forked chats: count it once |
| `tool_use` blocks | `used` |
| `promptSource`, `origin.kind` on `user` lines | What triggered the steps after it, for example `task-notification` |
| `attachment.type`: `prompt_snapshot`, `skill_listing`, `mcp_instructions_delta` | `sizes` |

## How to test a setting

1. Write it into a file outside the project.
2. Run `measure <project>` and `measure <project> --settings <file>` at the same time.
3. Compare the lists, not only the tokens.
4. In Git Bash, a prompt that starts with `/` is rewritten to a Windows path. Send it through stdin.
