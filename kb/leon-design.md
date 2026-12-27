---
date: 2026-12-26
related: [claude-code-context-load.md, architecture.md, cross-harness-plugins.md, setup.md]
synthesized_from:
  date: 2026-12-26
  topic: "Claude Code session that measured one long-running project, trimmed it, and turned the method into a skill"
  tool: claude-code
---

# Leon: design of the context cleaner

`leon` is a skill of the `context` plugin. It measures what a Claude Code project loads, uses and costs,
and cuts what the project's jobs do not need. Named after the cleaner in Luc Besson's film.

## Files

| File | Is |
|---|---|
| `plugins/context/skills/leon/SKILL.md` | The method, the table of settings, running cost, clean rooms |
| `plugins/context/skills/leon/scripts/leon.mjs` | `measure`, `sizes`, `used`, `cost`. Reads only |
| `plugins/context/skills/leon/scripts/carryout-on-compact.mjs` | Opt-in hook: the compaction summary becomes a carryout. An experiment |
| `plugins/context/test/*.test.mjs` | Script tests: `node --test plugins/context/test/*.test.mjs` |
| `plugins/context/test/leon-scenarios.md` | Tests of the skill text with fresh chats, and their results so far |
| [What Claude Code loads](claude-code-context-load.md) | The evidence behind the settings table |

## What the user asked for

- A tool to optimise the setup "per context and like the jobs that I expect to do in every project".
- It should start with measuring and optimising the usage.
- Cutting too much is fine, "because I want the ability to later tweak it to my needs".

## Decisions

| Decision | Why |
|---|---|
| Measure, do not guess | Two fresh chats without the skill, and the session that led to it, blamed connectors first. The largest cuts were built-in tools, which both fresh chats called uncuttable |
| Two problems, kept apart: fixed load and running cost | In the measured project, history cost several times more than the fixed load. Trimming tools alone would have missed it |
| Cuts go into the project, never into user or account settings | A cut for one project's jobs must not reach the others |
| Generous cuts plus a ledger, `.claude/leon.md` | JSON holds no comments, so without the ledger nobody knows why something is missing or how to get it back |
| Classes Keep, Cut, Ask | "Never used" is safe to cut. "Used, but replaceable" and safety nets are the user's call |
| Control flow is never cut: subagents, `loop`, `ScheduleWakeup`, `Cron*` | The user's rule, 2026-12-27. They decide how work runs, so "never used" says nothing about them. Hence no `disableBundledSkills`, which takes `loop` |
| Job profiles started with `claude --settings` | The only per-job switch found. Deny lists add up, so project settings hold only what every job can lose |
| The script prints names and numbers only | Chat logs hold private text |
| Scripts are in the skill's own folder, not in the plugin's `lib/` | The skill folder then also works alone, linked into `~/.claude/skills/` |
| The compaction hook is not wired by the plugin | A plugin hook would change the summary of every chat of every user of `context` |

## Open

- Desktop app: the effect of denying tools there was estimated, not measured.
- Job profiles: the switch is tested, a real set of profiles is not.
- Account plugins and skills cannot be hidden by a project in the desktop app. No way was found.
- Should the compaction summary be **replaced** by a carryout, or **followed** by one? The argument for
  replacing: only the task knows what matters, as with application-level acknowledgement in protocols.
  Against: a compacted chat cannot notice what it forgot. Suggested: replace only where the state lives
  outside the chat. A trial is running in one of the user's projects.
- Whether a plugin can ship an opt-in version of that hook: not looked into.

## Changing Leon

1. A setting stops working: test it as in [What Claude Code loads](claude-code-context-load.md), "How to test a
   setting", then correct that page and the table in `SKILL.md`.
2. `sizes` finds nothing or `used` counts zero: the log format changed. The fields it reads are listed on that page.
3. A price changes: `PRICE` in `leon.mjs`.
4. The skill text changes: run the scenarios in `leon-scenarios.md` again, first without the change.
