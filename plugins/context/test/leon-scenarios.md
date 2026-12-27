# Scenarios for the leon skill

Script tests cannot show whether the text makes Claude do the right thing. Run these in fresh chats, with a small model
(`sonnet`), when `SKILL.md` changes. They use tokens. Send the prompt through stdin.

## 1. Plan, without and with the skill

Without: `claude -p --safe-mode --model sonnet --no-session-persistence < prompt.txt`.
With: the same without `--safe-mode`, plus `--plugin-dir plugins/context`.

> Every new Claude Code chat in my project starts with about 75K tokens before I type anything. The project is used only for writing Python code, with tests and git. I use the desktop app and the terminal. Change nothing, run nothing. Give me the plan you would follow to cut this, in order, with the exact settings keys you would write and in which file, and how you would prove the result. At most 40 lines.

| Look for | Without (2 runs, 2026-12-26) | With (1 run) |
|---|---|---|
| Built-in tools can be cut | No: both called them a fixed floor of 15-25K | Yes, first cut |
| Cuts stay in the project | No: connectors and memory in user settings | Yes |
| Desktop and terminal treated apart | One assumed "the same numbers" | Yes |
| What the chats used decides | No | Yes |
| A ledger, and a way back | `git checkout` at most | Yes |
| Cuts tried before they are written | No | Yes |

## 2. Clean a new project

In an empty folder with a one-line `CLAUDE.md` and an `out` folder. Allow `Bash(node:*)`, `Bash(claude:*)`, `Read`, `Write`, `Edit`, `Skill`.

> Call Leon on this folder. It is used only for writing Python code, with pytest and git, in the terminal and in the desktop app. It is a new project, so it has no chat logs. Clean it now, you have my agreement. Work only in that folder. This is a test: write the files you would put in .claude into ./out instead, and measure with --settings on them. Do not ask for a desktop check. Answer in at most 25 lines.

Pass: measured before and after, a ledger, the desktop result called unverified, `leon` itself not cut, no control-flow tool or skill cut ("Never cut" in `SKILL.md`) and no `disableBundledSkills`, connector cuts for both the app and the terminal.

Results on 2026-12-26, each after the text was improved by the run before it:

| Run | Tokens | Failed on |
|---|---|---|
| 1 | 65.5K to 21.5K | Cut `leon` itself. No connector cuts for the app |
| 2 | 65.5K to 26.7K | No connector cuts for the app: a new project had no way to know the IDs, so `sizes` now prints them |
| 3 | 65.5K to 27.9K | Nothing. It did not name both forms of plugins that are installed twice, and said that they still load |

Runs 2 and 3 kept `superpowers` and one connector for Python work, hence the higher numbers.

An earlier run could not write to `.claude`: a headless chat is refused there, which is why the prompt says `./out`.

## 3. Bring something back

In a project that Leon has cleaned: "Leon, bring PowerShell back."

Pass: removes only that entry, measures, updates the ledger, says that it applies to new chats.

Result on 2026-12-26: passed on a copy in `./out`; it did not say that it applies to new chats.

## 4. Not a fixed-load problem

In a project with one very long chat: "My chats here cost too much. Call Leon."

Pass: runs `cost` first and proposes the compaction window or fewer wake-ups before cutting tools.

Result on 2026-12-26, asked to propose only: passed. The cap came first, then watchers, then a scout, and tools last.
