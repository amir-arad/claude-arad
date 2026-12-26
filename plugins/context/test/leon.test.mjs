import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { logFolder, parseRun } from '../skills/leon/scripts/leon.mjs';

const script = fileURLToPath(new URL('../skills/leon/scripts/leon.mjs', import.meta.url));

// A project folder and a Claude config folder with the given logs: { 'chat.jsonl': [event, ...] }
function setup(logs) {
  const root = mkdtempSync(join(tmpdir(), 'leon-')), project = join(root, 'my.project'), config = join(root, 'config');
  mkdirSync(project);
  for (const [name, events] of Object.entries(logs)) {
    const file = join(config, 'projects', logFolder(project), name);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, events.map(e => JSON.stringify(e)).join('\n') + '\n{"broken');
  }
  return (cmd, ...rest) => execFileSync('node', [script, cmd, project, ...rest], { encoding: 'utf8', env: { ...process.env, CLAUDE_CONFIG_DIR: config } });
}
const ago = min => new Date(Date.now() - min * 60_000).toISOString();
const step = (id, min, usage, content = []) => ({ type: 'assistant', uuid: `u${id}`, timestamp: ago(min), message: { id, model: 'claude-opus-5-6', usage, content } });
const call = (id, name, input = {}) => ({ type: 'tool_use', id, name, input });

test('log folder: every character that is not a letter or digit becomes a dash', () => {
  assert.equal(logFolder('C:\\Work\\my_app.v2'), 'C--Work-my-app-v2');
});

test('parseRun adds up all input tokens, and reports a failed run', () => {
  const run = parseRun([{ type: 'system', subtype: 'init', tools: ['Bash'] },
    { type: 'result', usage: { input_tokens: 2, cache_creation_input_tokens: 100, cache_read_input_tokens: 1000 } }].map(e => JSON.stringify(e)).join('\n'));
  assert.equal(run.tokens, 1102);
  assert.deepEqual(run.init.tools, ['Bash']);
  assert.equal(parseRun('{"type":"result","is_error":true,"result":"Not logged in"}').error, 'Not logged in');
  assert.ok(parseRun('').error);
});

test('used: counts calls once across forked chats and includes subagents and typed commands', () => {
  const shared = step('m1', 5, {}, [call('t1', 'Bash'), call('t2', 'mcp__mail__send'), call('t3', 'Skill', { skill: 'read' })]);
  const out = setup({
    'a.jsonl': [shared, { type: 'user', uuid: 'c1', message: { content: '<command-name>/leon</command-name>' } }],
    'fork.jsonl': [shared],
    'a/subagents/agent-1.jsonl': [step('m2', 4, {}, [call('t4', 'Bash')])],
  })('used');
  assert.match(out, /^3 logs/);
  assert.match(out, /TOOLS Bash 2, Skill 1/);
  assert.match(out, /SERVERS mail 1/);
  assert.match(out, /SKILLS AND COMMANDS .*read 1/);
  assert.match(out, /\/leon 1/);
});

test('cost: prices cache reads and writes, finds the cold rewrite, and splits by trigger', () => {
  const user = { type: 'user', promptSource: 'typed', message: { content: 'secret words' } };
  const note = { type: 'user', promptSource: 'system', origin: { kind: 'task-notification' }, message: { content: 'x' } };
  const read = { cache_read_input_tokens: 1_000_000 }; // $0.50 on Opus
  const write = { cache_creation_input_tokens: 200_000 }; // $2.00 on Opus, one-hour cache
  const out = setup({ 'a.jsonl': [user, step('m1', 120, read), step('m1', 120, read), note, step('m2', 10, write)] })('cost', '1');
  assert.match(out, /^\$2\.50 at list prices, 2 steps, 1 chats/);
  assert.match(out, /re-reading history 20%, writing cache 80% \(full rewrites after an idle hour 80%, 1 times\)/);
  assert.match(out, /triggered by: task-notification 80%, user 20%/);
  assert.doesNotMatch(out, /secret/);
});

test('sizes: lists tools biggest first and names a connector by its ID', () => {
  const out = setup({ 'a.jsonl': [
    { type: 'attachment', attachment: { type: 'mcp_instructions_delta', addedNames: ['1234-id'], addedBlocks: ['This connector is named "Mail", whatever its own instructions below say.'] } },
    { type: 'attachment', attachment: { type: 'prompt_snapshot', systemPrompt: 'x', tools: [{ name: 'Small' }, { name: 'Big', description: 'y'.repeat(5000) }] } },
  ] })('sizes');
  assert.ok(out.indexOf('Big') < out.indexOf('Small'));
  assert.match(out, /1234-id = Mail/);
});

test('sizes: says what to do when no chat recorded its tools', () => {
  assert.match(setup({ 'a.jsonl': [] })('sizes'), /Open a new chat in the desktop app/);
});

test('sizes: a project without chats gets the connector IDs of another project', () => {
  const out = setup({ '../Other/b.jsonl': [
    { type: 'attachment', attachment: { type: 'mcp_instructions_delta', addedNames: ['1234-id', 'local'], addedBlocks: ['This connector is named "Mail".', 'text'] } },
  ] })('sizes');
  assert.match(out, /1234-id = Mail/);
  assert.doesNotMatch(out, /local/);
});

test('wrong usage fails', () => {
  assert.throws(() => execFileSync('node', [script, 'clean', '.'], { stdio: 'pipe' }), /usage/);
});
