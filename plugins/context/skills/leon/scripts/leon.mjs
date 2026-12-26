// Leon measures what a Claude Code project loads, uses and costs. It changes nothing.
//   node leon.mjs measure <project> [--settings candidate.json] [--runs 2]  load of a fresh terminal chat (one tiny Haiku call per run)
//   node leon.mjs sizes   <project> [chat-id]  size of every tool, skill list and server instruction block in a recorded chat
//   node leon.mjs used    <project>            which tools, servers and skills the project's chats really called
//   node leon.mjs cost    <project> [days]     what its chats cost, and why
// Prints names and numbers only, never chat text.
import { spawn } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, realpathSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// From the stream-json output of `claude -p`: what loaded, and the tokens of the first answer.
export function parseRun(out) {
  const events = out.split('\n').filter(Boolean).flatMap(l => { try { return [JSON.parse(l)]; } catch { return []; } });
  const init = events.find(e => e.subtype === 'init'), end = events.find(e => e.type === 'result');
  if (!init || !end || end.is_error) return { error: end?.result || 'no result' };
  const u = end.usage;
  return { init, tokens: (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.cache_read_input_tokens || 0) };
}
// Claude Code's folder name for a project's logs.
export const logFolder = project => project.replace(/[^a-zA-Z0-9]/g, '-');

async function main() {
  const [cmd, dir, ...rest] = process.argv.slice(2);
  if (!['measure', 'sizes', 'used', 'cost'].includes(cmd) || !dir) {
    console.error('usage: node leon.mjs measure|sizes|used|cost <project folder> [...]');
    process.exit(2);
  }
  const project = resolve(dir);
  if (!existsSync(project)) throw new Error(`no such folder: ${project}`);
  const logs = join(process.env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude'), 'projects', logFolder(project));
  const opt = name => (rest.includes(name) ? rest[rest.indexOf(name) + 1] : undefined);
  const table = (map, n = Infinity) => [...map].sort((a, b) => b[1] - a[1]).slice(0, n);
  const add = (map, key, n = 1) => map.set(key, (map.get(key) || 0) + n);

  function chats(folder = logs) {
    if (!existsSync(folder)) return [];
    return readdirSync(folder, { recursive: true }).filter(f => f.endsWith('.jsonl')).map(f => join(folder, f))
      .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs);
  }
  function* lines(file) {
    for (const l of readFileSync(file, 'utf8').split('\n')) {
      if (!l) continue;
      try { yield JSON.parse(l); } catch { /* a line still being written */ }
    }
  }
  // "<id> = <name>" for each connector the desktop app adds, from a server instructions entry of a log.
  const instructionRows = a => (a.addedBlocks || []).map((b, i) => {
    const t = typeof b === 'string' ? b : JSON.stringify(b);
    const shown = t.match(/connector is named \\?"([^"\\]+)/)?.[1];
    return [`${a.addedNames?.[i] ?? '?'}${shown ? ` = ${shown}` : ''}`, t.length];
  });
  const isMain = f => !f.slice(logs.length + 1).match(/[\\/]/);

  if (cmd === 'measure') {
    const settings = opt('--settings');
    const args = ['-p', '--model', 'haiku', '--no-session-persistence', '--output-format', 'stream-json', '--verbose'];
    if (settings) args.push('--settings', resolve(settings));
    const run = () => new Promise((ok, fail) => {
      const p = spawn('claude', args, { cwd: project, stdio: ['pipe', 'pipe', 'pipe'] });
      let out = '', err = '';
      p.stdout.on('data', d => (out += d));
      p.stderr.on('data', d => (err += d));
      p.on('error', fail);
      p.on('close', () => {
        const run = parseRun(out);
        if (run.error) return fail(new Error(`claude failed: ${run.error} ${err}`.slice(0, 600)));
        ok(run);
      });
      p.stdin.end('Reply only: ok');
    });
    const results = await Promise.all(Array.from({ length: Number(opt('--runs') || 2) }, run));
    const { init } = results[0];
    console.log(`TOKENS at first answer: ${results.map(r => r.tokens).join(', ')}`);
    console.log(`TOOLS ${init.tools.length}: ${init.tools.filter(t => !t.startsWith('mcp__')).join(' ')}`);
    console.log(`SERVERS ${init.mcp_servers.length}: ${init.mcp_servers.map(s => `${s.name} (${s.status})`).join(', ')}`);
    console.log(`SKILLS ${init.skills?.length ?? 0}: ${(init.skills || []).join(' ')}`);
    console.log(`PLUGINS: ${(init.plugins || []).map(p => p.name).join(' ')}`);
  }

  if (cmd === 'sizes') {
    const wanted = rest[0];
    for (const f of chats().filter(isMain)) {
      if (wanted && !f.includes(wanted)) continue;
      let tools, sys, skills, instr;
      for (const d of lines(f)) {
        const a = d.attachment;
        if (!a) continue;
        if (a.type === 'prompt_snapshot' && a.tools && !tools) { tools = a.tools; sys = JSON.stringify(a.systemPrompt ?? '').length; }
        if (a.type === 'skill_listing' && !skills) skills = a;
        if (a.type === 'mcp_instructions_delta' && !instr) instr = a;
      }
      if (!tools) continue; // older or terminal chats may hold no snapshot
      const k = n => `${(n / 1000).toFixed(1)}K`;
      const list = tools.map(t => [t.name, JSON.stringify(t).length]);
      console.log(`CHAT ${f.slice(logs.length + 1)} of ${statSync(f).mtime.toISOString().slice(0, 16)}. Sizes in characters; about 4.5 make a token.`);
      console.log(`system prompt ${k(sys)}, tools loaded up front ${k(list.reduce((s, x) => s + x[1], 0))} (${list.length}), skills list ${k(JSON.stringify(skills?.content ?? '').length)} (${skills?.skillCount ?? '?'})`);
      for (const [n, s] of list.sort((a, b) => b[1] - a[1])) console.log(`  ${k(s).padStart(7)}  ${n}`);
      if (instr) {
        console.log('server instructions:');
        for (const [n, s] of instructionRows(instr).sort((a, b) => b[1] - a[1])) console.log(`  ${k(s).padStart(7)}  ${n}`);
      }
      process.exit(0);
    }
    console.log('No chat with a recorded tool list. Open a new chat in the desktop app, send one message, and try again; or use measure.');
    // The connectors' IDs are the same in every project, so take them from the newest chat of any.
    for (const f of chats(join(logs, '..'))) {
      for (const d of lines(f)) {
        const rows = d.attachment?.type === 'mcp_instructions_delta' ? instructionRows(d.attachment).filter(([n]) => n.includes(' = ')) : [];
        if (!rows.length) continue;
        console.log(`Connector IDs in the desktop app, from another project. Cut one with permissions.deny "mcp__<id>":\n${rows.map(([n]) => `  ${n}`).join('\n')}`);
        process.exit(0);
      }
    }
  }

  if (cmd === 'used') {
    const seen = new Set(), tools = new Map(), servers = new Map(), skills = new Map();
    const files = chats();
    for (const f of files) for (const d of lines(f)) {
      if (d.type === 'user') { // a skill the user typed
        const c = d.message?.content, t = typeof c === 'string' ? c : '';
        const m = t.match(/<command-name>\/?([\w:-]+)<\/command-name>/);
        if (m && !seen.has(d.uuid)) { seen.add(d.uuid); add(skills, `/${m[1]}`); }
      }
      if (d.type !== 'assistant' || !Array.isArray(d.message?.content)) continue;
      for (const b of d.message.content) {
        if (b.type !== 'tool_use' || seen.has(b.id)) continue; // forked chats repeat history
        seen.add(b.id);
        add(b.name.startsWith('mcp__') ? servers : tools, b.name.startsWith('mcp__') ? b.name.split('__')[1] : b.name);
        if (b.name === 'Skill') add(skills, b.input?.skill);
      }
    }
    const show = m => table(m).map(([n, c]) => `${n} ${c}`).join(', ') || 'none';
    console.log(`${files.length} logs, subagents included`);
    console.log(`TOOLS ${show(tools)}\nSERVERS ${show(servers)}\nSKILLS AND COMMANDS ${show(skills)}`);
  }

  if (cmd === 'cost') {
    // List prices per million tokens, input and output, as of December 2026. A subscription is not billed by them, but they weigh usage well.
    const PRICE = { fable: [10, 50], opus: [5, 25], sonnet: [3, 15], haiku: [1, 5] };
    const since = Date.now() - Number(rest[0] || 7) * 86_400_000;
    const seen = new Set(), all = [];
    for (const f of chats().reverse()) { // oldest first, so a fork's copied history counts for the original
      const c = { f: f.slice(logs.length + 1), usd: 0, read: 0, write: 0, out: 0, steps: 0, ctx: 0, max: 0, cold: 0, coldUsd: 0, by: new Map() };
      let trigger = isMain(f) ? 'user' : 'subagent', last = 0;
      for (const d of lines(f)) {
        if (d.type === 'user' && d.promptSource) trigger = d.origin?.kind || 'user';
        const u = d.message?.usage, at = Date.parse(d.timestamp);
        if (d.type !== 'assistant' || !u || seen.has(d.message.id)) continue;
        seen.add(d.message.id);
        if (at < since) { last = at; continue; }
        const p = Object.entries(PRICE).find(([n]) => (d.message.model || '').includes(n))?.[1] || [0, 0];
        const short = u.cache_creation?.ephemeral_5m_input_tokens || 0, w = u.cache_creation_input_tokens || 0, r = u.cache_read_input_tokens || 0;
        const write = ((w - short) * p[0] * 2 + short * p[0] * 1.25) / 1e6, read = (r * p[0] * 0.1) / 1e6, out = ((u.output_tokens || 0) * p[1]) / 1e6;
        const usd = write + read + out + ((u.input_tokens || 0) * p[0]) / 1e6, ctx = (u.input_tokens || 0) + w + r;
        c.usd += usd; c.read += read; c.write += write; c.out += out; c.steps++; c.ctx += ctx; c.max = Math.max(c.max, ctx);
        if (last && w > 100_000 && w > r && at - last > 3_300_000) { c.cold++; c.coldUsd += write; }
        add(c.by, trigger, usd);
        last = at;
      }
      if (c.steps) all.push(c);
    }
    const total = all.reduce((s, c) => s + c.usd, 0) || 1, pct = x => `${Math.round((100 * x) / total)}%`;
    const sum = k => all.reduce((s, c) => s + c[k], 0);
    console.log(`$${total.toFixed(2)} at list prices, ${sum('steps')} steps, ${all.length} chats`);
    console.log(`re-reading history ${pct(sum('read'))}, writing cache ${pct(sum('write'))} (full rewrites after an idle hour ${pct(sum('coldUsd'))}, ${sum('cold')} times), output ${pct(sum('out'))}`);
    const by = new Map();
    for (const c of all) for (const [t, v] of c.by) add(by, t, v);
    console.log(`triggered by: ${table(by).map(([t, v]) => `${t} ${pct(v)}`).join(', ')}`);
    console.log('share  steps  avg ctx  max ctx  chat');
    for (const c of all.sort((a, b) => b.usd - a.usd).slice(0, 10))
      console.log(`${pct(c.usd).padStart(5)}  ${String(c.steps).padStart(5)}  ${`${Math.round(c.ctx / c.steps / 1000)}K`.padStart(7)}  ${`${Math.round(c.max / 1000)}K`.padStart(7)}  ${c.f}`);
  }
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) await main();
