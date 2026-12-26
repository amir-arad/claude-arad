import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../skills/leon/scripts/carryout-on-compact.mjs', import.meta.url));
const run = (project, input, ...args) => execFileSync('node', [script, ...args],
  { encoding: 'utf8', input: JSON.stringify({ session_id: 'abcdefgh-1', cwd: project, ...input }), env: { ...process.env, CLAUDE_PROJECT_DIR: project } });
const folder = () => mkdtempSync(join(tmpdir(), 'carryout-'));

test('PreCompact prints instructions within the 10,000 character limit, with the log path and the project\'s own list', () => {
  const p = folder();
  mkdirSync(join(p, '.claude'));
  writeFileSync(join(p, '.claude/carryout-extra.md'), '- Every open ticket');
  const input = { hook_event_name: 'PreCompact', transcript_path: '/logs/chat.jsonl' };
  const replace = run(p, input, 'replace'), add = run(p, input, 'add');
  assert.match(replace, /write only a carryout/);
  assert.match(add, /Write the default summary, and end it/);
  for (const out of [replace, add]) {
    assert.match(out, /\/logs\/chat\.jsonl/);
    assert.match(out, /Every open ticket/);
    assert.ok(out.length < 10_000);
  }
});

test('PostCompact saves the summary where git ignores it', () => {
  const p = folder();
  assert.equal(run(p, { hook_event_name: 'PostCompact', compact_summary: 'Goal: x' }), '');
  const dir = join(p, '.claude/carryouts'), file = readdirSync(dir).find(f => f.endsWith('_abcdefgh.md'));
  assert.equal(readFileSync(join(dir, file), 'utf8'), 'Goal: x');
  assert.equal(readFileSync(join(dir, '.gitignore'), 'utf8'), '*\n');
});
