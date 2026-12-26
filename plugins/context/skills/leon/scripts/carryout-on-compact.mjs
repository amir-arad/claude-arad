// Makes Claude Code write its compaction summary as a carryout, and saves it. Opt-in, per project.
// Copy this file to <project>/.claude/hooks/ and add to <project>/.claude/settings.json:
//   "hooks": {
//     "PreCompact":  [{ "hooks": [{ "type": "command", "command": "node \"$CLAUDE_PROJECT_DIR/.claude/hooks/carryout-on-compact.mjs\" replace" }] }],
//     "PostCompact": [{ "hooks": [{ "type": "command", "command": "node \"$CLAUDE_PROJECT_DIR/.claude/hooks/carryout-on-compact.mjs\"" }] }]
//   }
// Mode: "replace" writes only the carryout, "add" keeps the default summary and ends it with the carryout.
// What this project's chats must never lose can be listed in <project>/.claude/carryout-extra.md.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const input = JSON.parse(readFileSync(0, 'utf8'));
const project = process.env.CLAUDE_PROJECT_DIR || input.cwd;

if (input.hook_event_name === 'PreCompact') {
  const extra = join(project, '.claude/carryout-extra.md');
  // Claude Code uses what is printed here as instructions for the summary, up to 10,000 characters.
  console.log(`${process.argv[2] === 'add'
    ? 'Write the default summary, and end it with a carryout by the rules below.'
    : 'The user replaces the default summary format. Inside the summary tags write only a carryout, by the rules below. Do not write the numbered sections (Primary Request and Intent, Key Technical Concepts, Files and Code Sections, All user messages, and so on): the carryout stands instead of them.'}
It continues in this same chat, so print it as plain text, not in a code block.

A carryout is a knowledge brief: facts, never instructions, as short as it can be. Use only the parts that apply:
- Goal: what done looks like, in one sentence.
- Constraints: the user's hard rules, in their exact words.
- Artifacts: exact paths, IDs and URLs, copied, never paraphrased.
- Where it stands: what is done, what is left, and what still runs in the background.
- Decisions the user made, and choices still open, reported as open.
- Findings that would be costly to rediscover, and blockers that exist now.
- The full log of this chat, for details missing here: ${input.transcript_path ?? 'unknown'}
Leave out history, reasoning, and anything that CLAUDE.md, memory or skills already say.
${existsSync(extra) ? `\nThis project's chats also need:\n${readFileSync(extra, 'utf8')}` : ''}`);
} else if (input.hook_event_name === 'PostCompact') {
  const dir = join(project, '.claude/carryouts');
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, '.gitignore'), '*\n'); // may hold private material
  const stamp = new Date().toISOString().slice(0, 19).replaceAll(':', '-');
  writeFileSync(join(dir, `${stamp}_${input.session_id.slice(0, 8)}.md`), input.compact_summary);
}
