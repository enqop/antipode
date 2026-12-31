// The skills, the agents and the plugin: is everything there that they speak of?
// Whether they are good, no test can say.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { lessons } from '../src/content/curriculum.js';
import { skills, spoken } from '../src/content/skills.js';
import { talks } from '../src/content/talks.js';
import { beginnings, play } from '../src/content/playground.js';
import { loadLesson } from '../src/lesson.js';
import { commands } from '../src/cli/commands.js';
import { run } from '../src/sim/run.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (p) => readFile(join(root, p), 'utf8');
const exists = (p) => stat(join(root, p)).then(() => true, () => false);
const head = (text) => Object.fromEntries(/^---\n([\s\S]*?)\n---\n/.exec(text)[1].split('\n').map((l) => [l.slice(0, l.indexOf(':')), l.slice(l.indexOf(':') + 2)]));

const made = await readdir(join(root, '.claude/skills'));
const agents = (await readdir(join(root, '.claude/agents'))).map((f) => f.replace('.md', ''));
const texts = Object.fromEntries(await Promise.all([
  ...made.map(async (id) => [id, await read(`.claude/skills/${id}/SKILL.md`)]),
  ...agents.map(async (id) => [id, await read(`.claude/agents/${id}.md`)]),
]));
texts.traps = await read('.claude/skills/architect/traps.md');

test('the page and the folder know the same skills, and each says when it is for', () => {
  assert.deepEqual([...made].sort(), skills.map((s) => s.id).sort());
  for (const id of made) {
    const h = head(texts[id]);
    assert.equal(h.name, id);
    assert.ok(h.description.length > 80 && h.description.length < 1024, `${id}: ${h.description.length} characters`);
    assert.match(texts[id], /\$ARGUMENTS/);
  }
  for (const id of agents) assert.ok(head(texts[id]).description.length > 80, id);
});

test('every file, command, skill, agent and lesson that they name is there', async () => {
  const ids = new Set(lessons.map((l) => l.id));
  for (const [id, text] of Object.entries(texts)) {
    for (const [, path] of text.matchAll(/\$\{CLAUDE_SKILL_DIR\}\/([\w./-]*\w)/g)) assert.ok(await exists(join('.claude/skills', id, path)), `${id}: ${path}`);
    for (const [, c] of text.matchAll(/\bantipode (run|stranger|new|lesson|start|check|hint|answer|next|find|price|help|open|threats|[a-z]+ing)\b/g)) assert.ok(commands[c] || ['open'].includes(c), `${id}: antipode ${c}`);
    for (const [, b] of text.matchAll(/\bantipode new ([\w-]+)/g)) assert.ok(beginnings.some((x) => x.id === b), `${id}: antipode new ${b}`);
    for (const [, s] of text.matchAll(/`\/([a-z-]+)`/g)) assert.ok(made.includes(s), `${id}: /${s}`);
    for (const [, a] of text.matchAll(/the agent `([\w-]+)`/g)) assert.ok(agents.includes(a), `${id}: ${a}`);
    assert.ok(!/\b(NEVER|ALWAYS|MUST|IMPORTANT)\b/.test(text), `${id}: say why, and do not shout`);
    assert.ok(!/—|–/.test(text), `${id}: a dash`);
  }
  for (const l of texts.traps.split('\n').filter((x) => x.startsWith('- '))) {
    const named = [...(/((?:`[a-z0-9-]+`(?:, )?)+)$/.exec(l)?.[1] ?? '').matchAll(/`([a-z0-9-]+)`/g)].map((m) => m[1]);
    assert.ok(named.length, `no lesson for: ${l.slice(0, 60)}`);
    for (const n of named) assert.ok(ids.has(n), `traps: there is no lesson ${n}`);
  }
});

test('every lesson ends with something to say, to a skill that exists', async () => {
  for (const { id } of lessons) {
    const { ask } = (await loadLesson(id)).ends;
    assert.ok(made.includes(/^\/([a-z-]+) \S/.exec(ask)?.[1]), `${id}: ${ask}`);
  }
  assert.equal(spoken('/mentor Why?', true), '/antipode-lessons:mentor Why?');
});

test('the plugin has everything', async () => {
  const plugin = JSON.parse(await read('.claude-plugin/plugin.json'));
  const market = JSON.parse(await read('.claude-plugin/marketplace.json'));
  const pack = JSON.parse(await read('package.json'));
  assert.deepEqual([plugin.version, market.plugins[0].name], [pack.version, plugin.name]);
  assert.deepEqual(plugin.agents.map((a) => a.replace(/^.*\/|\.md$/g, '')).sort(), [...agents].sort());
  for (const p of [...plugin.agents, ...plugin.skills]) assert.ok(await exists(p), p);
  const { permissions } = JSON.parse(await read('.claude/settings.json'));
  const asks = (command) => permissions.ask.some((r) => new RegExp(`^${r.replace(/^Bash\(|\)$/g, '').replace(/[.+^${}()|[\]\\?]/g, '\\$&').replace(/ \*$/, '( .*)?').replace(/\*/g, '.*')}$`).test(command));
  for (const c of ['npx wrangler deploy', 'npx wrangler deploy --env staging', 'wrangler versions deploy', 'npx wrangler rollback', 'npx wrangler d1 execute shop --remote --command "DROP TABLE x"', 'npx wrangler r2 bucket delete photos', 'npx wrangler secret put KEY', 'terraform apply tfplan', 'cd infra && terraform destroy', 'git push origin main', 'npm run deploy']) assert.ok(asks(c), c);
  for (const c of ['npx wrangler dev', 'npm test', 'npx wrangler tail', 'terraform plan -out tfplan']) assert.ok(!asks(c), c);
});

test('the three conversations: the numbers of the planet fit the words', async () => {
  const seen = {};
  for (const t of talks) {
    assert.ok(made.includes(t.skill));
    let now;
    let before;
    for (const m of t.moves) {
      if (m.run) {
        const r = await play({ files: { ...t.files, ...m.in } }, run);
        assert.ok(r.ok, `${t.id}: ${r.mistake?.message}`);
        [before, now] = [now, r.report];
        (seen[t.id] ??= []).push(now);
        const p = t.picture(now);
        assert.ok(p.bars?.length || p.dots?.length);
      } else if (m.say) assert.ok(!/undefined|NaN/.test(m.say(now, before)));
    }
  }
  const sydney = (r) => r.visits.find((v) => v.who === 'Bruno').ms;
  const seats = (r) => r.visits.filter((v) => v.status === 200).length;
  assert.ok(sydney(seen.mentor[0]) > 3 * sydney(seen.mentor[1]));
  assert.ok(seats(seen.break[0]) > 10 && seats(seen.break[1]) === 10);
  assert.ok(seen.architect[0].bill.total > 300 && seen.architect[1].bill.total < 6);
});
