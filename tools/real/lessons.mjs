// Would Wrangler take it? Packs the files of every step, before and after the solution,
// the way `wrangler deploy` does, and stops right before sending them.
//
//   npm install --prefix tools/real
//   node tools/real/lessons.mjs            all lessons
//   node tools/real/lessons.mjs kv d1      some of them

import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { execFile } from 'node:child_process';
import { lessons } from '../../src/content/curriculum.js';
import { beginnings } from '../../src/content/playground.js';
import { loadLesson, filesAt } from '../../src/lesson.js';
import { fine } from './different.mjs';

const wrangler = resolve(process.env.WRANGLER ?? new URL('./node_modules/wrangler/bin/wrangler.js', import.meta.url).pathname);
const wanted = process.argv.slice(2);
const jobs = new Map();
for (const { id } of lessons.filter((l) => !wanted.length || wanted.includes(l.id))) {
  const l = await loadLesson(id);
  for (let i = 0; i < l.steps.length; i++) {
    for (const solved of [false, true]) {
      const files = await filesAt(l, i, solved);
      const config = Object.keys(files).find((f) => /(^|\/)wrangler\.jsonc$/.test(f));
      if (config) jobs.set(JSON.stringify(files), { name: `${id} ${i + 1}${solved ? ', solved' : ''}`, files });
    }
  }
}
if (!wanted.length || wanted.includes('playground')) for (const b of beginnings) if (b.files['wrangler.jsonc']) jobs.set(JSON.stringify(b.files), { name: `playground: ${b.id}`, files: b.files });

const PACKAGES = ['pg'];
const base = await mkdtemp(join(tmpdir(), 'lenticular-'));
const queue = [...jobs.values()];
let n = 0;
let bad = 0;
const pack = (config, cwd) => new Promise((done) => {
  execFile(process.execPath, [wrangler, 'deploy', '--dry-run', '--config', config, '--outdir', join(cwd, 'out')], { cwd, env: { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1', WRANGLER_HIDE_BANNER: 'true' } }, (error, out, err) => done({ error, text: `${out}\n${err}`.replace(/\x1b\[[\d;]*m/g, '') }));
});
async function work() {
  for (let job; (job = queue.shift()); ) {
    const cwd = join(base, String(n++));
    for (const [path, text] of Object.entries(job.files)) {
      await mkdir(dirname(join(cwd, path)), { recursive: true });
      await writeFile(join(cwd, path), text);
    }
    // Packages that a lesson would install. Here it is enough that they exist.
    for (const p of PACKAGES) await mkdir(join(cwd, 'node_modules', p), { recursive: true }), await writeFile(join(cwd, 'node_modules', p, 'index.js'), 'export class Client {}');
    for (const config of Object.keys(job.files).filter((f) => /(^|\/)wrangler\.jsonc$/.test(f))) {
      const assets = /"directory":\s*"([^"]+)"/.exec(job.files[config])?.[1];
      if (assets) await mkdir(join(cwd, dirname(config), assets), { recursive: true });
      const { error, text } = await pack(config, cwd);
      const said = [...text.matchAll(/\[(?:WARNING|ERROR)\]\s*([\s\S]*?)(?=\n\n\n|\n\s*[▲✘]|$)/g)].map((m) => m[1].trim()).filter((m) => !fine.some((f) => f.test(m)));
      if (error || said.length) (bad++, console.log(`${job.name} (${config})\n    ${(said.join('\n') || text.slice(-1500)).replace(/\n/g, '\n    ')}`));
    }
  }
}
await Promise.all(Array.from({ length: 4 }, work));
await rm(base, { recursive: true });
console.log(`${jobs.size} projects packed, ${bad} with something to say.`);
process.exitCode = bad ? 1 : 0;
