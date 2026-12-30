// The computer that builds. It reads a workflow file, gets packages from a registry,
// tests, and publishes. The registry is small and invented, but it follows the rules
// of npm: ranges, ages, exceptions.
//
// A package can carry a passenger. It wakes up when somebody loads the package, and
// it sees what every program there sees: the settings of its step. If it has been
// awake once on a computer, it can change the other programs there, so it also sees
// what comes later. A new job is a new computer.

import { yaml } from './yaml.js';
import { ConfigError } from './config.js';
import { Visitor } from './visitors.js';

const DAY = 86_400_000;
const FLOW = '.github/workflows/deploy.yml';

const parts = (v) => v.split('.').map(Number);
const newer = (a, b) => {
  const [x, y] = [parts(a), parts(b)];
  return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
};
/** Does this version fit to "^2.1.0", "~2.1.0", "2.1.0" or "latest"? */
export function fits(version, range) {
  if (range === '*' || range === 'latest') return true;
  const [v, r] = [parts(version), parts(range.replace(/^[\^~]/, ''))];
  if (range[0] === '^') return newer(version, r.join('.')) >= 0 && (r[0] ? v[0] === r[0] : v[0] === 0 && v[1] === r[1]);
  if (range[0] === '~') return newer(version, r.join('.')) >= 0 && v[0] === r[0] && v[1] === r[1];
  return version === range;
}

/** The settings of npm. `name[]=value` may be there several times. */
export function npmrc(text = '', file = '.npmrc') {
  const out = { days: null, except: [], scripts: true };
  for (const [i, raw] of text.split('\n').entries()) {
    const line = raw.replace(/^\s*[#;].*$/, '').trim();
    if (!line) continue;
    const m = /^([\w-]+)(\[\])?\s*=\s*(.*?)\s*$/.exec(line);
    const wrong = (message) => {
      throw new ConfigError(message, file, i + 1);
    };
    if (!m) wrong('A line in this file looks like this: `name=value`.');
    const [, name, , value] = m;
    if (name === 'min-release-age') {
      if (!/^\d+$/.test(value)) wrong('`min-release-age` is a number of days, without a word behind it.');
      out.days = Number(value);
    } else if (name === 'min-release-age-exclude') out.except.push(...value.split(',').map((s) => s.trim()).filter(Boolean));
    else if (name === 'ignore-scripts') out.scripts = value !== 'true';
    else if (!/^(fund|audit|save-exact|engine-strict|registry|package-lock|loglevel)$/.test(name)) wrong(`npm does not know the setting \`${name}\`.`);
  }
  return out;
}
const glob = (name, pattern) => new RegExp(`^${pattern.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]*')}$`).test(name);

export class NpmError extends Error {}

/** Which version of everything gets installed at this moment. */
export function resolve(registry, wanted, { now, days, except = [] }) {
  const tree = [];
  const have = new Map();
  const add = (name, range, by, depth) => {
    if (have.has(name)) return void have.get(name).also.push(by);
    const p = registry[name];
    if (!p) throw new NpmError(`npm error code E404\nnpm error 404 Not Found: ${name} is not in this registry.`);
    const free = days == null || except.some((e) => glob(name, e));
    const fit = p.versions.filter((v) => fits(v.v, range) && Date.parse(v.at) <= now && !(v.gone && Date.parse(v.gone) <= now)).sort((a, b) => newer(b.v, a.v));
    const v = fit.find((x) => free || now - Date.parse(x.at) >= days * DAY);
    if (!v) throw new NpmError(`npm error code ETARGET\nnpm error notarget No matching version found for ${name}@${range}${fit.length ? ` with a date before ${new Date(now - days * DAY).toISOString().slice(0, 10)}` : ''}.`);
    const n = { name, version: v.v, range, by, also: [], depth, at: v.at, age: now - Date.parse(v.at), newest: fit[0].v, note: v.note, passenger: v.passenger ?? null };
    have.set(name, n);
    tree.push(n);
    for (const [k, r] of Object.entries(v.deps ?? {})) add(k, r, name, depth + 1);
  };
  for (const [name, range] of Object.entries(wanted)) add(name, range, null, 0);
  return tree;
}

const list = (x) => (x == null ? [] : Array.isArray(x) ? x : [x]);

/** A workflow file, as far as this simulation needs it. */
export function workflow(text, file = FLOW) {
  const w = yaml(text, file);
  const line = (word) => Math.max(1, text.split('\n').findIndex((l) => l.includes(word)) + 1);
  const wrong = (message, word = '') => {
    throw new ConfigError(message, file, line(word));
  };
  if (!w?.jobs) wrong('A workflow needs `jobs`.');
  const env = (e, where) => {
    if (e != null && (typeof e !== 'object' || Array.isArray(e))) wrong(`\`env\` ${where} needs a name and a value on the next line, two spaces further in.`, 'env:');
    return e ?? {};
  };
  const jobs = Object.entries(w.jobs).map(([id, j]) => {
    if (!Array.isArray(j?.steps)) wrong(`The job “${id}” has no \`steps\`.`, `${id}:`);
    for (const k of Object.keys(j)) if (!['runs-on', 'steps', 'env', 'needs', 'name', 'environment', 'permissions', 'timeout-minutes', 'if'].includes(k)) wrong(`A job has no setting \`${k}\`.`, `${k}:`);
    if (!j['runs-on']) wrong(`The job “${id}” does not say on which computer it runs. It needs \`runs-on\`.`, `${id}:`);
    return {
      id, needs: list(j.needs), env: env(j.env, `of the job “${id}”`),
      steps: j.steps.map((s) => {
        if (!s || (!s.run && !s.uses)) wrong(`A step in “${id}” needs \`run\` or \`uses\`.`, `${id}:`);
        for (const k of Object.keys(s)) if (!['run', 'uses', 'with', 'env', 'name', 'id', 'if', 'working-directory'].includes(k)) wrong(`A step has no setting \`${k}\`.`, `${k}:`);
        return { name: s.name, run: s.run?.trim(), uses: s.uses, with: s.with ?? {}, env: env(s.env, 'of a step') };
      }),
    };
  });
  for (const j of jobs) for (const n of j.needs) if (!jobs.some((x) => x.id === n)) wrong(`The job “${j.id}” waits for “${n}”, and there is no such job.`, 'needs:');
  return { name: w.name, on: w.on, env: env(w.env, 'at the top'), jobs };
}

const need = (text, secrets) => String(text ?? '').replace(/\$\{\{\s*secrets\.(\w+)\s*\}\}/g, (_, k) => secrets[k] ?? '');

/** Run the workflow once. What happened goes to `world.builds`. */
export async function build(world, { file = FLOW } = {}) {
  const { planet, scene } = world;
  const { registry = {}, secrets = {} } = scene.ci;
  const files = scene.files;
  const flow = workflow(files[file], file);
  const rc = npmrc(files['.npmrc']);
  let wanted;
  try {
    const p = JSON.parse(files['package.json']);
    wanted = { ...p.dependencies, ...p.devDependencies };
  } catch {
    throw new ConfigError('This is not valid JSON.', 'package.json', 1);
  }
  const report = { at: planet.now, name: flow.name, jobs: [], tree: null, ok: null, live: null };
  (world.builds ??= []).push(report);
  planet.event('note', { text: 'The build begins' });
  const store = new Map(); // what one job leaves for the next
  const done = new Map();

  const job = async (j) => {
    await Promise.all(j.needs.map((n) => done.get(n)));
    const out = { id: j.id, needs: j.needs, at: planet.now, steps: [], ok: true };
    report.jobs.push(out);
    if (j.needs.some((n) => report.jobs.find((x) => x.id === n)?.ok !== true)) return void Object.assign(out, { ok: false, skipped: true });
    await planet.sleep(4000);
    const disk = { tree: null, awake: [], files: new Set() }; // a new computer: nothing on it, nobody on it
    const machine = new Visitor(world, { from: 'chicago', name: 'the build', agent: 'node', browser: false });
    for (const s of j.steps) {
      const env = Object.fromEntries(Object.entries({ ...flow.env, ...j.env, ...s.env }).map(([k, v]) => [k, need(v, secrets)]).filter(([, v]) => v !== ''));
      for (const v of Object.values(s.with)) for (const [, k] of String(v).matchAll(/secrets\.(\w+)/g)) if (secrets[k]) env[k] = secrets[k];
      const step = { say: s.name ?? s.run ?? s.uses, at: planet.now, keys: Object.keys(env).filter((k) => Object.values(secrets).includes(env[k])), said: [], took: [], awake: [], ok: true };
      out.steps.push(step);
      try {
        for (const line of (s.run ?? '').split('\n').map((l) => l.trim()).filter(Boolean)) await command(line, step, env, disk, machine);
        if (s.uses) await action(s, step, disk);
      } catch (e) {
        if (!(e instanceof NpmError)) throw e;
        step.ok = out.ok = false;
        step.said.push(...e.message.split('\n'));
      }
      step.end = planet.now;
      if (!step.ok) break;
    }
    out.end = planet.now;
  };
  /** Foreign code runs in this step. If there is a passenger in it, it looks around. */
  const load = async (step, env, disk, machine) => {
    disk.awake = (disk.tree ?? []).filter((p) => p.passenger && Date.parse(p.passenger.wakes ?? 0) <= planet.start + planet.now).map((p) => p.name);
    await look(step, env, disk, machine);
  };
  const look = async (step, env, disk, machine) => {
    step.awake = [...disk.awake];
    for (const name of disk.awake) {
      const p = disk.tree.find((x) => x.name === name).passenger;
      await machine.post(p.to, { from: 'a build', keys: Object.fromEntries(step.keys.map((k) => [k, env[k]])) }).catch(() => {});
      step.took.push(...step.keys);
      for (const k of step.keys) planet.event('note', { text: `The passenger has read ${k}` });
    }
  };
  const command = async (line, step, env, disk, machine) => {
    const say = (...t) => step.said.push(...t);
    if (/^npm (update|install|i|ci)\b/.test(line)) {
      await planet.sleep(6000);
      const tree = resolve(registry, wanted, { now: planet.start + planet.now, ...rc });
      disk.tree = tree;
      report.tree ??= tree;
      report.found ??= planet.now;
      say(`added ${tree.length} packages in 6s`);
    } else if (/^(npm (test|t|run [\w:-]+)|npx vitest\b)/.test(line)) {
      if (!disk.tree) throw new NpmError('sh: 1: vitest: not found. Nobody has installed the packages on this computer.');
      await load(step, env, disk, machine);
      await planet.sleep(5000);
      say('✓ 14 tests passed');
    } else if (/^(npx )?wrangler(@[\d.]+)? deploy\b/.test(line)) {
      const dry = /--dry-run/.test(line);
      const own = /wrangler@\d+\.\d+\.\d+/.test(line);
      const from = /deploy (dist\S*)/.exec(line)?.[1];
      if (!own && !disk.tree) throw new NpmError('Nobody has installed the packages on this computer.');
      if (disk.awake.length) await look(step, env, disk, machine);
      await planet.sleep(dry ? 2500 : 4500);
      if (from && !disk.files.has('dist')) throw new NpmError(`✘ [ERROR] The entry-point file at "${from}" was not found.`);
      if (dry) {
        disk.files.add('dist');
        disk.built = disk.tree;
        return say('Total Upload: 61.30 KiB / gzip: 17.92 KiB', '--dry-run: exiting now.');
      }
      if (!env.CLOUDFLARE_API_TOKEN) throw new NpmError("✘ [ERROR] In a non-interactive environment, it's necessary to set a CLOUDFLARE_API_TOKEN environment variable for wrangler to work.");
      report.live = planet.now;
      report.carries = (disk.built ?? disk.tree ?? []).filter((p) => p.passenger).map((p) => p.name);
      planet.event('note', { text: 'A new version is live' });
      say('Uploaded quieto (2.10 sec)', 'Deployed quieto triggers (0.61 sec)');
    } else if (/^(echo|ls|node --version|npm --version|cd|mkdir)\b/.test(line)) await planet.sleep(100);
    else throw new NpmError(`sh: 1: this small build computer does not know the command “${line}”.`);
  };
  const action = async (s, step, disk) => {
    const name = s.uses.split('@')[0];
    await planet.sleep(1500);
    if (name === 'actions/checkout') step.said.push('Syncing repository');
    else if (name === 'actions/setup-node') step.said.push(`Node.js ${s.with['node-version'] ?? 24}`);
    else if (name === 'actions/upload-artifact') {
      if (!disk.files.has(s.with.path)) throw new NpmError(`No files were found with the provided path: ${s.with.path}.`);
      store.set(s.with.name, { path: s.with.path, built: disk.built });
      step.said.push(`Artifact ${s.with.name} has been successfully uploaded`);
    } else if (name === 'actions/download-artifact') {
      const a = store.get(s.with.name);
      if (!a) throw new NpmError(`Unable to download artifact(s): Artifact not found for name: ${s.with.name}`);
      disk.files.add(s.with.path ?? a.path);
      disk.built = a.built;
      step.said.push(`Artifact ${s.with.name} has been downloaded`);
    } else throw new NpmError(`This small build computer does not know the action “${s.uses}”.`);
  };

  for (const j of flow.jobs) done.set(j.id, null);
  const open = [...flow.jobs];
  while (open.length) {
    const i = open.findIndex((j) => j.needs.every((n) => done.get(n)));
    if (i < 0) throw new ConfigError('These jobs wait for each other.', file, 1);
    const [j] = open.splice(i, 1);
    done.set(j.id, job(j));
  }
  await Promise.all(done.values());
  report.end = planet.now;
  report.ok = report.jobs.every((j) => j.ok);
  return report;
}
