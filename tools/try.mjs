// Read a lesson the way it comes out: every step, with its numbers and texts.
//   node tools/try.mjs <lesson> [step] [knob=value …]
import { loadLesson, perform, filesAt } from '../src/lesson.js';

const [id, only, ...pairs] = process.argv.slice(2);
const lesson = await loadLesson(id);
// A list, as in plan=look,keys,roll, has commas.
const value = (v) => (v.includes(',') ? v.split(',').filter(Boolean) : v === 'true' ? true : v === 'false' ? false : v !== '' && !Number.isNaN(Number(v)) ? Number(v) : v);
const knobs = Object.fromEntries(pairs.map((p) => [p.split('=')[0], value(p.split('=')[1])]));

const show = (r, s) => {
  if (!r.ok) return console.log(`    ✗ ${r.mistake.file ?? ''}:${r.mistake.line ?? ''} ${r.mistake.message}\n${r.mistake.stack ?? ''}`);
  for (const [k, v, n] of r.read) console.log(`    ${k}: ${v} ${n ?? ''}`);
  if (r.goal) console.log(`    goal: ${r.goal.met ? 'reached' : r.goal.why}`);
  if (r.right !== undefined) console.log(`    guess: ${s.guess.options[r.right]}\n    why: ${r.why}`);
  if (r.broken !== undefined) console.log(`    claim: ${r.broken ? 'broken' : 'holds'}`);
  if (r.after) console.log(`    after: ${r.after}`);
  if (r.tells) console.log(`    answers: ${JSON.stringify(Object.values(r.tells).reduce((o, t) => ((o[t] = (o[t] ?? 0) + 1), o), {}))}`);
};

for (const [i, s] of lesson.steps.entries()) {
  if (only && only !== '-' && Number(only) !== i) continue;
  console.log(`\n${i}  ${s.title}`);
  if (!s.scene) continue;
  show(await perform({ id, step: i, knobs }), s);
  if (s.answer) {
    console.log('  with the solution');
    show(await perform({ id, step: i, files: await filesAt(lesson, i, true), knobs: s.best }), s);
  }
  if (s.knobs && !pairs.length) for (const k of s.knobs) for (const v of (k.options?.map((o) => o.value ?? o) ?? (k.pool ? [s.best[k.id]] : undefined) ?? k.values ?? [k.min, k.max])) {
    console.log(`  ${k.id} = ${JSON.stringify(v)}`);
    show(await perform({ id, step: i, knobs: { [k.id]: v } }), s);
  }
}
