---
name: leon
description: Use when a Claude Code project, chat or worker loads too much context or uses too many tokens - "clean this project", "call Leon", "why is a new chat already at 70K", trimming tools, connectors, plugins or skills to the jobs a project is for, bringing back something that was trimmed, chats that compact too often or cost too much, or launching an isolated clean-room worker.
---

# Leon

Leon cleans. He finds what a project's chats load, use and cost, and cuts what its jobs do not need. Every cut is measured, written down, and easy to take back.

Two separate problems. Find out which one it is before cutting:

| Problem | Seen in | Section |
|---|---|---|
| **Fixed load**: a new chat is big before any work | `measure`, `sizes` | The job |
| **Running cost**: chats grow long, and every step re-reads them | `cost` | Running cost |

Fixed load is paid on every step and shrinks the room before compaction. In long chats, history costs far more.

## Tools

`node "${CLAUDE_SKILL_DIR}/scripts/leon.mjs" <command> <project folder>`. It changes nothing and prints no chat text.

| Command | Shows |
|---|---|
| `measure` | Tokens, tools, servers, skills and plugins of a fresh **terminal** chat. Two tiny Haiku calls. `--settings candidate.json` tries settings on top of the project's without writing them there |
| `sizes [chat-id]` | Size of each tool, the skills list and each server's instructions, from the newest chat that recorded them. This is how to see the **desktop** app, and which connector has which ID |
| `used` | What the project's chats really called |
| `cost [days]` | Share per chat, average context, cold rewrites, and what triggered the use |

## The job

1. **Jobs.** Write down what this project's chats are for. Take it from the user's words, `CLAUDE.md` and `used`. Ask only if these do not settle it. Also ask where the chats run: desktop app, terminal, or a worker.
2. **Look.** Run `used`, `measure`, `sizes`, and `cost` together. Read the project's `.claude/settings*.json`, `.claude/leon.md` and `~/.claude/settings.json`.
3. **Sort** every loaded item into one of these, biggest first:

   | Class | Rule |
   |---|---|
   | Keep | A job needs it, or it was used and nothing else does the same |
   | Cut | Never used, and no job needs it |
   | Ask | Used, but something else can do it. Or a safety net: hooks, review skills, memory |

4. **Try.** Put the cuts in a candidate file outside the project and run `measure --settings` on it, before writing anything into the project. (The sync keys can only be tested in place.) A cut that changes nothing is dropped, not kept "to be safe".
5. **Show** the plan: item, size, times used, class, what is lost. Apply when the user agrees, or at once if they already told you to clean.
6. **Apply** to `<project>/.claude/settings.json`. Merge into what is there. If the user works in the desktop app, every connector that is cut also gets its `mcp__<id>` line in `permissions.deny`. Never cut `leon`: if its listing must go, `skillOverrides: {"leon": "user-invocable-only"}` keeps `/leon`. User-wide settings and account-wide connector switches touch every project: only when the user asks for that.
7. **Prove.** `measure` again, then one call in which a fresh chat uses each kind of tool the jobs need. For the desktop app, ask the user to open a new chat and look at its Context panel, or run `sizes` on it. Until then, say that the desktop result is not verified.
8. **Write the ledger**, below.

Cut generously: with the ledger, bringing something back takes one line.

### Never cut: control flow

These decide how work runs, not what it is about, so every job may need them. Class Keep, even if never used, and never offered as a cut. Only the user naming one of them changes that.

- Subagents: `Agent` (listed as `Task` by `measure`), `SendMessage`, `ListAgents`, `TaskStop`, `Monitor`
- Repeating and waking: `ScheduleWakeup`, `CronCreate`, `CronDelete`, `CronList`
- Skills: `loop`, and `Skill` and `ToolSearch`, which load the rest

After the cuts, check that `measure` still lists the ones it listed before. If an earlier cleaning removed one, propose bringing it back.

### The ledger

`<project>/.claude/leon.md`, since JSON cannot hold comments:

```markdown
# What Leon cut here
Jobs: <what the chats are for>. Runs in: <desktop, terminal>.

| Date | Load | Where measured |
|---|---|---|

| Cut | Setting | Size | Used before | Lost with it | Bring it back |
|---|---|---|---|---|---|

Kept on purpose: <item: reason>
Tried, no effect: <item>
```

**"Bring X back"**: find its row, remove its setting, `measure`, update the ledger. It applies to new chats.

### Several jobs in one project

The project's settings hold only the cuts that **every** job can live with. Each job gets `.claude/leon/<job>.json` with its further cuts, started with `claude --settings .claude/leon/<job>.json`. Deny lists add up and cannot be undone by a profile, so a profile can only cut more. The desktop app has no such switch: there, use separate project folders.

## What cuts what

| Target | Setting | Notes |
|---|---|---|
| **Built-in tools** | `permissions.deny: ["Workflow"]` | A bare name takes the tool out of the context; a scoped rule such as `Bash(rm *)` does not. Usually the largest cut, and the one people think is impossible. Look first at `Workflow`, `PowerShell` (if Bash does the work), `Artifact*`, plugin suggestions |
| **Tools of the desktop app** | `permissions.deny: ["mcp__claude-artifacts", "mcp__visualize"]` | Server name without a tool name denies all of it. `mcp__Claude_Browser` is large; ask |
| Connectors, terminal | `deniedMcpServers: [{"serverName": "claude.ai Gmail"}]`, or `disableClaudeAiConnectors: true` for all | Prints a warning about "enterprise policy"; it means this list |
| Connectors, desktop app | `permissions.deny: ["mcp__<connector id>"]` | The app adds connectors itself and ignores the row above. `sizes` prints the IDs, also for a project without chats |
| Local MCP servers | `deniedMcpServers: [{"serverName": "<name>"}]` | |
| Plugins, with their skills, hooks and servers | `enabledPlugins: {"<name>@<marketplace>": false}` | Whole plugins only: one skill of a plugin cannot be hidden. Names are in `~/.claude/settings.json`. Account plugins are `<name>@synced`; a plugin installed both ways needs both names. The desktop app still adds those |
| Own and account skills | `skillOverrides: {"<name>": "off"}` | Without a prefix: `docx`, not `anthropic-skills:docx`. No effect on plugin skills. In the desktop app no effect on account skills |
| Bundled skills | `skillOverrides: {"<name>": "off"}`, one line each | Not `disableBundledSkills`: it also takes `loop`, and `skillOverrides: {"loop": "on"}` does not bring it back |
| All account skills and plugins | `syncClaudeAiSkills: false`, `syncClaudeAiPlugins: false` | Work only from the project's `.claude/settings.local.json`, and then touch only that project. Ignored in `settings.json`. In user settings they apply everywhere and move the downloaded copies to a trash folder |
| Memory | `autoMemoryEnabled: false` | Loses what was learned; ask |
| `CLAUDE.md`, session-start hooks | Edit them | Move reference text to files that are read when needed |

**Not worth cutting:** tools listed as deferred. Only their names and their server's instructions are loaded, so ten connectors come to a few thousand tokens.

**Cannot be cut by a project:** the system prompt, and account plugins and skills in the desktop app. Those need the account's own switch, which affects every chat.

**Desktop and terminal differ.** The same project once measured 79K in the app and 49K in the terminal. Measure where the user works.

## Running cost

Run `cost`. Then, by what it shows:

| Shows | Do |
|---|---|
| High average context | `autoCompactWindow: 200000` in the project. Check `autoCompactEnabled`: it may be `false` in the user's settings, and then the project needs `true`. About 33K is held back, so it compacts at about 167K. Working room is that minus the fixed load |
| "Full rewrites after an idle hour" | The cache lasts an hour, and the next step writes the whole history again at 20 times the read price. The cap makes it smaller; a new chat after a long break avoids it |
| Many steps from `task-notification` | A watcher may only wake the chat for a decision. Use one background command that ends at the first such event, not a monitor that reports every change |
| History full of reading | A subagent on a small model reads and returns at most 20 lines. The main chat decides |
| Few steps, high cost | The model or the effort is too high for the job. Compare the re-read cost first: it is often the larger part |

**What survives compaction** can be chosen: the output of a `PreCompact` hook becomes the instructions for the summary, and a `PostCompact` hook can save it. `${CLAUDE_SKILL_DIR}/scripts/carryout-on-compact.mjs` does both, by the rules of the `carryout` skill; its first lines show the settings. It is an experiment, off unless a project turns it on. `replace` only where the real state lives outside the chat, such as a tracker or a repository; otherwise `add`. Copy the script into the project first: a plugin's folder changes with each version.

## Clean room, for workers

A worker should get only what its job names, and nothing personal.

**You control the launch command:**

```bash
claude -p --setting-sources project --strict-mcp-config --mcp-config worker-mcp.json \
  --disable-slash-commands --tools "Bash,Read,Edit,Write,Glob,Grep,Agent" "<task>"
```

About 19K tokens with no MCP server, 3K of it for `Agent`. It ignores the user's settings, plugins, skills and connectors. It has subagents, but no `loop` and no wake-ups: a `-p` worker ends with its task. For a worker that stays open, drop `--disable-slash-commands` and add the tools under "Never cut". `--mcp-config` is left out when no server is needed. `--bare` is smaller still, but said "Not logged in" with a subscription login.

**You control only the repository** (a pod or service that starts Claude itself): commit both files to the folder where Claude starts, which may not be the product repository.

- `.claude/settings.json`: `{"disableClaudeAiConnectors": true, "skillOverrides": {"<bundled skill>": "off"}, "autoMemoryEnabled": false}`, with a line for each bundled skill that the job does not need
- `.claude/settings.local.json`: `{"syncClaudeAiSkills": false, "syncClaudeAiPlugins": false}`

With `disableBundledSkills`, which also removed `loop`, this took one from 48K to 32K; expect a little less. Add a `permissions.deny` list for more. `CLAUDE_CONFIG_DIR` cannot be set from project settings. The account's e-mail address stays in the context; no setting for it was found.

Check a clean room from inside: ask a new Haiku chat which MCP servers, skills and memory it has.

## Report

Before and after in one table, where each was measured, what the user will miss, and what is not verified. Estimates are called estimates.

These facts were tested in December 2026 with Claude Code 2.1.327. If a setting has no effect, check the current docs, and correct this file.
