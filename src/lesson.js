// A lesson is a folder: some real files, and lesson.js, which says what to do
// with them. This module runs one step of it. The page calls it in a background
// thread; the tests and the command line call it directly.

import { run } from './sim/run.js';

/**
 * Where the lessons come from: here, from the folder. In the page they are packed, and src/ui/packed.js
 * puts its own two functions in this place.
 */
export const source = {
  lesson: async (id) => (await import(/* @vite-ignore */ `../lessons/${id}/lesson.js`)).default,
  text: async (id, name) => (await import('node:fs/promises')).readFile(`${import.meta.dirname}/../lessons/${id}/${name}`, 'utf8'),
};

export async function loadLesson(id) {
  if (!/^[a-z0-9-]+$/.test(id)) throw new Error('That is not the name of a lesson.');
  return source.lesson(id);
}

const texts = new Map();
/** The text of a file in the folder of a lesson. */
function text(id, name) {
  const key = `${id}/${name}`;
  if (!texts.has(key)) texts.set(key, source.text(id, name));
  return texts.get(key);
}

/** Change a text the way a careful person would: every `from` has to be there exactly once. */
export function patch(source, changes) {
  let out = source;
  for (const [from, to] of changes) {
    const at = out.indexOf(from);
    if (at < 0) throw new Error(`Cannot find: ${from}`);
    if (out.indexOf(from, at + 1) >= 0) throw new Error(`Found more than once: ${from}`);
    out = out.slice(0, at) + to + out.slice(at + from.length);
  }
  return out;
}

/**
 * The files as they are when a step begins: as they came, with the solutions of
 * the steps before, and with what the knobs say. With `solved`, with the solution
 * of this step too.
 */
export async function filesAt(lesson, step, solved = false) {
  let files = {};
  for (const [path, name] of Object.entries(lesson.files ?? {})) files[path] = await text(lesson.id, name);
  for (let i = 0; i <= step; i++) {
    const s = lesson.steps[i];
    for (const [path, name] of Object.entries(s.files ?? {})) {
      if (name === null) delete files[path];
      else files[path] = await text(lesson.id, name);
    }
    if (i === step) files = turnKnobs(s, files, knobsOf(s));
    if (i < step || solved) for (const [path, changes] of Object.entries(s.answer ?? {})) files[path] = patch(files[path], changes);
  }
  return files;
}

export const knobsOf = (step) => Object.fromEntries((step.knobs ?? []).map((k) => [k.id, k.value]));

/** A knob can be a number in a file, or the choice between whole files. Turning it changes the file. */
export function turnKnobs(step, files, knobs) {
  const out = { ...files };
  for (const k of step.knobs ?? []) {
    if (!k.file || knobs[k.id] === undefined) continue;
    if (k.pick) out[k.file] = files[k.pick[knobs[k.id]]];
    else out[k.file] = out[k.file].replace(k.at, (all, before) => before + knobs[k.id]);
  }
  return out;
}

/** Run a step and judge what came out. Returns plain data that can be sent between threads. */
export async function perform({ id, step, files, knobs }) {
  const lesson = await loadLesson(id);
  const s = lesson.steps[step];
  const k = { ...knobsOf(s), ...knobs };
  files = files ? { ...(await filesAt(lesson, step)), ...files } : turnKnobs(s, await filesAt(lesson, step), k);
  const scene = await s.scene({ k, files });
  const report = await run({ seed: 5, files: scene.files === undefined ? files : undefined, ...scene });
  if (!report.ok) return { ok: false, mistake: report.mistake };
  if (report.notes.length) return { ok: false, mistake: { message: report.notes[0].message, stack: report.notes[0].stack } };
  const out = { ok: true, report };
  out.read = s.read?.(report, k) ?? [];
  if (s.after) out.after = typeof s.after === 'function' ? s.after(report, k) : s.after;
  if (s.guess) out.right = typeof s.guess.right === 'function' ? s.guess.right(report, k) : s.guess.right;
  if (s.guess) out.why = typeof s.guess.why === 'function' ? s.guess.why(report, k) : s.guess.why;
  if (s.goal) {
    const said = s.goal.test(report, k, files);
    out.goal = said === true ? { met: true } : { met: false, why: said || 'Not yet.' };
  }
  if (s.break) out.broken = Boolean(s.break.broken(report, k));
  if (s.tell) out.tells = Object.fromEntries(report.visits.map((v) => [v.id, s.tell(v, k)]));
  if (s.focus) out.focus = s.focus(report, k);
  return out;
}
