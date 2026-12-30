// Every diagram can be drawn: known parts, arrows that do not run through something, words that fit.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lessons, parts } from '../src/content/curriculum.js';
import { chapters, diagrams, read, world } from '../src/content/diagrams.js';

const all = [...Object.entries(diagrams), ...Object.entries(chapters).map(([k, d]) => [`chapter ${k}`, d]), ['world', world]];

test('every lesson and every chapter has a diagram', () => {
  assert.deepEqual(Object.keys(diagrams).sort(), lessons.map((l) => l.id).sort());
  assert.deepEqual(Object.keys(chapters), parts.map((p) => p.id));
  assert.deepEqual(read(world).ways.map((w) => w.name), parts.map((p) => p.id));
});

for (const [id, spec] of all) test(id, () => {
  const d = read(spec);
  const problems = [];
  for (const p of d.parts) if (!p.say) problems.push(`unknown part ${p.key}`);
  if (new Set(d.parts.map((p) => p.key)).size !== d.parts.length) problems.push('a part is there twice');
  const used = new Set();
  for (const w of d.ways) for (const s of w.steps) {
    const what = `${w.name}: ${s.stay ? `@${s.stay}` : `${s.from} > ${s.to}`}`;
    if (s.label.length > 34) problems.push(`${what}: “${s.label}” is too long`);
    if (/—/.test(s.label + s.say)) problems.push(`${what}: a long dash`);
    if (!s.label && !s.say) problems.push(`${what}: says nothing`);
    if (s.stay) { used.add(s.stay); if (!d.at[s.stay]) problems.push(`${what}: no such part`); continue; }
    const [a, b] = [d.at[s.from], d.at[s.to]];
    if (!a || !b) { problems.push(`${what}: no such part`); continue; }
    used.add(s.from).add(s.to);
    if (d.bow(s.from, s.to)) continue;
    const between = d.parts.some((p) => p !== a && p !== b
      && ((a.y === b.y && p.y === a.y && (p.x - a.x) * (p.x - b.x) < 0) || (a.x === b.x && p.x === a.x && (p.y - a.y) * (p.y - b.y) < 0)));
    if (between) problems.push(`${what}: runs through another part`);
    if (a.x !== b.x && a.y !== b.y && Math.abs(a.x - b.x) > 1) problems.push(`${what}: too far for a slanted arrow`);
  }
  for (const p of d.parts) if (!used.has(p.key)) problems.push(`${p.key} has no arrow`);
  assert.deepEqual(problems, []);
});
