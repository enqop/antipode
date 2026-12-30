// Would Terraform take it? Runs `terraform validate` with Cloudflare's own provider on
// every .tf file of the lessons, before and after the solution, and on labs/comet.
//
//   terraform providers mirror /tmp/mirror      once, in a folder that uses cloudflare/cloudflare v5
//   MIRROR=/tmp/mirror node tools/real/terraform.mjs [lesson …]

import { mkdtemp, mkdir, readFile, writeFile, rm, symlink, copyFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { execFile } from 'node:child_process';
import { lessons } from '../../src/content/curriculum.js';
import { errors } from '../../src/content/errors.js';
import { beginnings } from '../../src/content/playground.js';
import { loadLesson, filesAt } from '../../src/lesson.js';

const terraform = process.env.TERRAFORM ?? 'terraform';
const wanted = process.argv.slice(2);
const jobs = new Map();
const add = (name, files) => {
  const tf = Object.entries(files).filter(([p]) => p.endsWith('.tf'));
  if (tf.length) jobs.set(JSON.stringify(tf), { name, files: tf });
};
for (const { id } of lessons.filter((l) => !wanted.length || wanted.includes(l.id))) {
  const l = await loadLesson(id);
  for (let i = 0; i < l.steps.length; i++) for (const solved of [false, true]) {
    // Files that a step keeps ready for later are not part of the project yet.
    const shown = l.steps[i].show ?? l.steps.slice(0, i).findLast((s) => s.show)?.show;
    const files = await filesAt(l, i, solved);
    add(`${id} ${i + 1}${solved ? ', solved' : ''}`, shown ? Object.fromEntries(shown.filter((p) => files[p]).map((p) => [p, files[p]])) : files);
  }
  for (const [path, text] of l.ends?.real?.files ?? []) add(`${id}, on your own account: ${path}`, { [path.endsWith('.tf') ? 'real.tf' : path]: text });
  for (const s of l.steps) if (s.more?.file?.endsWith('.tf')) add(`${id}, more: ${s.more.title}`, { 'more.tf': s.more.code });
}
if (!wanted.length) {
  for (const e of errors) for (const [i, [name, text]] of [e.was, e.now].entries()) if (name.endsWith('.tf')) add(`error ${e.id}${i ? ', repaired' : ''}`, { [name]: text });
  for (const b of beginnings) add(`playground: ${b.id}`, b.files);
  const comet = new URL('../../labs/comet/infra/main.tf', import.meta.url);
  add('labs/comet', { 'main.tf': await readFile(comet, 'utf8') });
}

const run = (args, cwd) => new Promise((done) => execFile(terraform, args, { cwd, env: { ...process.env, CHECKPOINT_DISABLE: '1' } }, (error, out, err) => done({ error, out, err })));
const base = await mkdtemp(join(tmpdir(), 'lenticular-'));
const provider = 'terraform {\n  required_providers {\n    cloudflare = {\n      source  = "cloudflare/cloudflare"\n      version = "~> 5.0"\n    }\n  }\n}\n';
const home = join(base, 'home');
await mkdir(home);
await writeFile(join(home, 'provider.tf'), provider);
const first = await run(['init', '-input=false', ...(process.env.MIRROR ? [`-plugin-dir=${process.env.MIRROR}`] : [])], home);
if (first.error) throw new Error(first.err || first.out);

let n = 0;
let bad = 0;
const queue = [...jobs.values()];
async function work() {
  for (let job; (job = queue.shift()); ) {
    const cwd = join(base, String(n++));
    await mkdir(cwd);
    await symlink(join(home, '.terraform'), join(cwd, '.terraform'));
    await copyFile(join(home, '.terraform.lock.hcl'), join(cwd, '.terraform.lock.hcl'));
    const all = job.files.map(([, t]) => t).join('\n');
    if (!/required_providers/.test(all)) await writeFile(join(cwd, 'provider.tf'), provider);
    // Lessons show the interesting part. What it takes from elsewhere is declared here.
    const known = new Set([...all.matchAll(/^variable "(\w+)"/gm)].map((m) => m[1]));
    const missing = [...new Set([...all.matchAll(/\bvar\.(\w+)/g)].map((m) => m[1]))].filter((v) => !known.has(v));
    await writeFile(join(cwd, 'missing.tf'), missing.map((v) => `variable "${v}" {}\n`).join(''));
    for (const [path, text] of job.files) await writeFile(join(cwd, basename(path)), text);
    const { out, err } = await run(['validate', '-json', '-no-color'], cwd);
    let said;
    try {
      said = JSON.parse(out).diagnostics;
    } catch {
      said = [{ summary: err || out }];
    }
    if (said.length) (bad++, console.log(`${job.name}\n${said.map((d) => `    ${d.severity}: ${d.summary}. ${d.detail ?? ''} ${d.range ? `(${d.range.filename}:${d.range.start.line}: ${d.snippet?.code.trim()})` : ''}`).join('\n')}`));
  }
}
await Promise.all(Array.from({ length: 4 }, work));
await rm(base, { recursive: true });
console.log(`${jobs.size} sets of settings read, ${bad} with something to say.`);
process.exitCode = bad ? 1 : 0;
