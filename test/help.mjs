import { run } from '../src/sim/run.js';

/** A Worker in one string and some people to use it. */
export const scene = (code, more = {}) => {
  const { config = {}, ...rest } = more;
  return {
    files: { 'src/index.js': code, 'wrangler.jsonc': JSON.stringify({ name: 'test', main: 'src/index.js', compatibility_date: '2026-12-01', ...config }) },
    ...rest,
  };
};

/** Run it and insist that nothing in the scene itself went wrong. */
export async function go(s) {
  const r = await run(s);
  if (!r.ok) throw new Error(`${r.mistake.file}:${r.mistake.line} ${r.mistake.message}`);
  if (r.notes.length) throw new Error(r.notes.map((n) => n.stack).join('\n'));
  return r;
}

export { run };
