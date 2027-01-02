// What `antipode <command>` does. Each command gets its arguments and says what
// it has to say. bin/antipode.mjs only decides which of them runs.

import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { lessons, parts, lesson as about, partOf } from '../content/curriculum.js';
import { find as findProducts } from '../content/atlas.js';
import { glossary } from '../content/glossary.js';
import { errors } from '../content/errors.js';
import { threats, threat, threatsFile, mine, GROUPS, HAVE, LAYERS } from '../content/threats.js';
import { beginnings } from '../content/playground.js';
import { honest } from '../content/honest.js';
import { facts, fact, link, CHECKED } from '../../facts/facts.js';
import { elsewhere } from '../../facts/elsewhere.js';
import { SENTENCES } from '../sim/night.js';
import { bill, dollars } from '../sim/bill.js';
import { loadLesson, filesAt, perform, patch } from '../lesson.js';
import { diffText } from '../diff.js';
import { runFolder, visit } from './run.js';
import { bold, dim, green, red, plain, table, mistake, night, notebook, data, money, wrap } from './print.js';

export class Usage extends Error {}
/** For people: lines that fit into the window. */
const say = (...lines) => console.log(process.stdout.isTTY ? wrap(lines.join('\n'), process.stdout.columns) : lines.join('\n'));
/** For programs, and for code: exactly as it is. */
const raw = (text) => console.log(text);
const fail = (text) => {
  throw new Usage(text);
};

/** Words, and options with a value or without: --json, --say "…" (as often as you like). */
export function parse(args, { flags = [], many = [] } = {}) {
  const out = { _: [] };
  for (let i = 0; i < args.length; i++) {
    const m = /^--([\w-]+)(?:=([\s\S]*))?$/.exec(args[i]);
    if (!m) {
      out._.push(args[i]);
      continue;
    }
    const [, name, value] = m;
    if (flags.includes(name)) out[name] = true;
    else {
      const v = value ?? args[++i] ?? fail(`--${name} needs a value.`);
      if (many.includes(name)) (out[name] ??= []).push(v);
      else out[name] = v;
    }
  }
  return out;
}
const only = (o, names) => {
  for (const k of Object.keys(o)) if (k !== '_' && !names.includes(k)) fail(`There is no option --${k} here. There is ${names.map((n) => `--${n}`).join(', ')}.`);
  return o;
};

// ------------------------------------------------------------------- run ---

const FOLDER = ['night', 'say', 'env', 'seed', 'domain', 'json', 'full'];
async function words(o) {
  if (!o.night) return undefined;
  return o.night === '-' ? readAll(process.stdin) : readFile(o.night, 'utf8').catch(() => fail(`There is no file ${o.night}.`));
}
async function readAll(stream) {
  let s = '';
  for await (const c of stream) s += c;
  return s;
}

export async function run(args) {
  const o = only(parse(args, { flags: ['json', 'full', 'all'], many: ['say'] }), [...FOLDER, 'all']);
  const r = await runFolder(o._[0] ?? '.', { night: await words(o), say: o.say, env: o.env, seed: o.seed, domain: o.domain });
  return result(r, o, () => night(r, { all: o.all }));
}

export async function stranger(args) {
  const o = only(parse(args, { flags: ['json', 'full'], many: ['say', 'try', 'form'] }), [...FOLDER, 'try', 'form', 'field', 'number', 'cookie']);
  const r = await visit(o._[0] ?? '.', { say: o.say, env: o.env, seed: o.seed, domain: o.domain, tries: o.try, forms: o.form, field: o.field, number: o.number, cookie: o.cookie, ...(o.night && { night: await words(o) }) });
  return result(r, o, () => notebook(r));
}

function result(r, o, text) {
  if (o.json) {
    raw(JSON.stringify(r.ok ? data(r, o.full) : r, null, 1));
    return r.ok ? 0 : 1;
  }
  if (!r.ok) {
    say(`${red('It did not start.')} ${mistake(r.mistake)}`, ...r.notes.map((n) => `  ${n}`));
    return 1;
  }
  say(text());
  return 0;
}

export async function make(args) {
  const { _: [id, folder] } = parse(args);
  if (!id) return say('Beginnings for a night of your own: antipode new <name> <folder>', '', ...table(beginnings.map((b) => [b.id, b.name, b.say]))), 0;
  const b = beginnings.find((x) => x.id === id) ?? fail(`There is no beginning called ${id}. There is ${beginnings.map((x) => x.id).join(', ')}.`);
  const at = folder ?? join('my', id);
  await put(at, b.files);
  say(`${bold(at)} holds ${Object.keys(b.files).join(', ')}.`, `Change something, and then: antipode run ${at}`);
  return 0;
}

async function put(folder, files) {
  if ((await readdir(folder).catch(() => [])).length) fail(`${folder} is not empty. Choose another folder, so that nothing of yours is overwritten.`);
  for (const [path, text] of Object.entries(files)) {
    await mkdir(join(folder, path, '..'), { recursive: true });
    await writeFile(join(folder, path), text);
  }
}

// --------------------------------------------------------------- lessons ---

const STATE = '.antipode.json';
const text = async (l, i) => {
  const s = l.steps[i];
  const out = [bold(`${about(l.id).title}, step ${i} of ${l.steps.length - 1}: ${s.title}`), '', plain((s.text ?? '').trim())];
  if (s.guess) out.push('', `${bold('Guess first.')} ${plain(s.guess.ask)}`, ...s.guess.options.map((x) => `  - ${plain(typeof x === 'string' ? x : x.say)}`));
  if (s.goal) out.push('', `${bold('Your goal.')} ${plain(s.goal.say)}`);
  return out.join('\n');
};

export async function lesson(args) {
  const o = only(parse(args, { flags: ['json', 'solution'] }), ['json', 'solution']);
  const [id, step] = o._;
  if (!id) {
    if (o.json) return raw(JSON.stringify(parts.map((p) => ({ ...p, lessons: lessons.filter((l) => l.part === p.id) })), null, 1)), 0;
    for (const p of parts) say(bold(p.title), ...table(lessons.filter((l) => l.part === p.id).map((l) => [l.id, l.title, dim(l.line)])), '');
    say('Read one: antipode lesson cache. Work on one in your own editor: antipode start cache');
    return 0;
  }
  if (!about(id)) fail(`There is no lesson called ${id}. “antipode lesson” shows all of them, and “antipode find ${id}” looks for the word.`);
  const l = await loadLesson(id);
  if (o.json) return raw(JSON.stringify({ ...about(id), part: partOf(id).title, steps: l.steps.map((s, i) => ({ step: i, title: s.title, text: s.text, guess: s.guess && { ask: s.guess.ask, options: s.guess.options }, goal: s.goal?.say, hints: s.hints, because: s.because, knobs: s.knobs?.map((k) => k.label), solution: o.solution ? s.answer : s.answer && 'with --solution' })), ends: l.ends, recall: l.recall }, null, 1)), 0;
  if (step === undefined) say(bold(about(id).title), about(id).line, '', ...table(l.steps.map((s, i) => [String(i), s.title, dim(s.goal ? plain(s.goal.say) : s.guess ? plain(s.guess.ask) : '')])), '', `A step in full: antipode lesson ${id} 0. On the page: #${id}`);
  else {
    const i = Number(step);
    if (!l.steps[i]) fail(`${id} has the steps 0 to ${l.steps.length - 1}.`);
    say(await text(l, i));
    if (o.solution && l.steps[i].answer) raw(`\n${await solution(l, i)}`);
  }
  return 0;
}

const isWork = (s) => Boolean(s.goal && s.answer);
async function solution(l, i) {
  const now = await filesAt(l, i);
  return Object.entries(l.steps[i].answer).map(([path, changes]) => `${bold(path)}\n${diffText(now[path], patch(now[path], changes))}`).join('\n\n');
}

export async function start(args) {
  const o = only(parse(args), ['step']);
  const [id, folder = join('my', id ?? '')] = o._;
  if (!id || !about(id)) fail(id ? `There is no lesson called ${id}.` : 'Which lesson? For example: antipode start cache');
  const l = await loadLesson(id);
  const step = o.step === undefined ? l.steps.findIndex(isWork) : Number(o.step);
  if (step < 0) return say(`${about(id).title} has nothing to write. It is for the page: antipode open, and then #${id}`), 0;
  if (!l.steps[step]) fail(`${id} has the steps 0 to ${l.steps.length - 1}.`);
  if (!isWork(l.steps[step])) {
    const work = l.steps.flatMap((s, i) => (isWork(s) ? [i] : []));
    fail(`Step ${step} has nothing to write. Read it with: antipode lesson ${id} ${step}. ${work.length ? `There is something to write in step ${work.join(', ')}.` : `The whole lesson is for the page: antipode open, and then #${id}`}`);
  }
  await put(folder, { ...(await filesAt(l, step)), [STATE]: `${JSON.stringify({ lesson: id, step, hints: 0 })}\n` });
  say(await text(l, step), '', `The files are in ${bold(folder)}. Change them, and then: ${bold(`antipode check ${folder}`)}`);
  return 0;
}

/** The folder that somebody works in, and where they are. */
async function desk(folder = '.') {
  const file = join(folder, STATE);
  const state = JSON.parse(await readFile(file, 'utf8').catch(() => fail(`${folder} was not made by “antipode start”. Is it the right folder?`)));
  const l = await loadLesson(state.lesson);
  const files = {};
  for (const path of Object.keys(await filesAt(l, state.step))) files[path] = await readFile(join(folder, path), 'utf8').catch(() => fail(`${path} is gone.`));
  return { folder, l, files, ...state, keep: (more) => writeFile(file, `${JSON.stringify({ lesson: state.lesson, step: state.step, hints: state.hints, ...more })}\n`) };
}

export async function check(args) {
  const o = only(parse(args, { flags: ['json'] }), ['json']);
  const d = await desk(o._[0]);
  const s = d.l.steps[d.step];
  const r = await perform({ id: d.lesson, step: d.step, files: d.files });
  if (o.json) return raw(JSON.stringify({ lesson: d.lesson, step: d.step, ok: r.ok, mistake: r.mistake, read: r.read && Object.fromEntries(r.read), goal: r.goal, after: r.after }, null, 1)), r.goal?.met ? 0 : 1;
  if (!r.ok) return say(`${red('It did not run.')} ${mistake(r.mistake)}`), 1;
  if (r.read.length) say(...table(r.read), '');
  if (r.after) say(plain(r.after), '');
  if (!r.goal?.met) return say(`${bold('Not yet.')} ${plain(r.goal?.why ?? '')}`, '', dim(`Stuck? antipode hint ${d.folder}`)), 1;
  say(`${green('Reached.')} ${plain(s.goal.met ?? '')}`, ...(s.because ? ['', plain(s.because)] : []), '', `Go on: antipode next ${d.folder}`);
  return 0;
}

export async function hint(args) {
  const d = await desk(args[0]);
  const all = d.l.steps[d.step].hints ?? [];
  if (!all.length) return say('This step has no hints.', ...(d.l.steps[d.step].goal ? [`${bold('Your goal.')} ${plain(d.l.steps[d.step].goal.say)}`] : [`Go on: antipode next ${d.folder}`])), 0;
  const i = Math.min(d.hints, all.length - 1);
  await d.keep({ hints: i + 1 });
  say(`${bold(`Hint ${i + 1} of ${all.length}.`)} ${plain(all[i])}`);
  return 0;
}

export async function answer(args) {
  const d = await desk(args[0]);
  raw(await solution(d.l, d.step));
  if (d.l.steps[d.step].because) say('', plain(d.l.steps[d.step].because));
  return 0;
}

/** Write it down without covering anything: when the name is taken, the next one gets a number. */
async function keep(folder, path, text) {
  for (let n = 1; ; n++) {
    const name = n === 1 ? path : path.replace(/mine$/, `mine-${n}`);
    const there = await readFile(join(folder, name), 'utf8').catch(() => null);
    if (there === text) return name;
    if (there !== null) continue;
    await writeFile(join(folder, name), text);
    return name;
  }
}

export async function next(args) {
  const d = await desk(args[0]);
  const { steps } = d.l;
  let i = d.step + 1;
  while (steps[i] && !isWork(steps[i])) {
    say(await text(d.l, i), '');
    i++;
  }
  if (!steps[i]) {
    say(`That was ${bold(about(d.lesson).title)}. ${plain(d.l.ends?.keep ?? '')}`);
    const after = lessons[lessons.findIndex((l) => l.id === d.lesson) + 1];
    if (after) say('', `The next one is ${bold(after.title)}: ${after.line}`, `antipode start ${after.id}`);
    return 0;
  }
  // The files of the next step, with what was right before. What they wrote stays next to it.
  const files = await filesAt(d.l, i);
  const kept = [];
  for (const [path, now] of Object.entries(files)) {
    const mine = d.files[path];
    if (mine === now) continue;
    if (mine !== undefined) kept.push(await keep(d.folder, `${path}.step-${d.step}.mine`, mine));
    await mkdir(join(d.folder, path, '..'), { recursive: true });
    await writeFile(join(d.folder, path), now);
  }
  await d.keep({ step: i, hints: 0 });
  say(await text(d.l, i), '', dim(`The files are those of this step now.${kept.length ? ` What you wrote is still there: ${kept.join(', ')}.` : ''}`));
  return 0;
}

// ------------------------------------------------------------------ find ---

export function search(query) {
  const terms = query.toLowerCase().match(/[\p{L}\p{N}_.-]+/gu) ?? [];
  const score = (...fields) => {
    let sum = 0;
    for (const t of terms) {
      const at = fields.findIndex((f) => f && String(f).toLowerCase().includes(t));
      if (at < 0) return 0;
      sum += fields.length - at;
    }
    return sum;
  };
  const top = (all, fields, n) => all.map((x) => [score(...fields(x)), x]).filter(([s]) => s).sort((a, b) => b[0] - a[0]).slice(0, n).map(([, x]) => x);
  return {
    errors: top(errors, (e) => [e.code, e.name, e.sees, e.short], 5).map((e) => ({ code: e.code, name: e.name, means: e.means, repair: e.repair, never: e.never, look: e.find, docs: `https://developers.cloudflare.com${e.docs}`, lesson: e.lesson })),
    products: findProducts(query).slice(0, terms.length ? 5 : 0).map((p) => ({ name: p.name, is: p.is, want: p.want, not: p.not, price: p.price, plan: p.plan, docs: p.docs && (p.docs.startsWith('http') ? p.docs : `https://developers.cloudflare.com${p.docs}`), lesson: p.lesson })),
    facts: top(Object.entries({ ...facts, ...elsewhere }), ([id, f]) => [id, f.say, f.q], 8).map(([id, f]) => ({ id, say: f.say, value: f.v, quote: f.q, source: link(f) })),
    threats: top(threats, (t) => [t.name, t.short, t.what, t.do], 4).map((t) => ({ id: t.id, name: t.name, short: t.short, do: t.do, lessons: t.lessons })),
    lessons: top(lessons, (l) => [l.id, l.title, l.products.join(' '), l.line], 5).map((l) => ({ id: l.id, title: l.title, line: l.line })),
    words: top(Object.entries(glossary), ([w, t]) => [w, t], 4).map(([word, means]) => ({ word, means })),
  };
}

export async function find(args) {
  const o = only(parse(args, { flags: ['json'] }), ['json']);
  const query = o._.join(' ') || fail('What are you looking for? For example: antipode find 1101, or: antipode find d1 rows');
  const r = search(query);
  if (o.json) return raw(JSON.stringify(r, null, 1)), 0;
  if (!Object.values(r).some((l) => l.length)) return say(`Nothing here knows “${query}”. Try one word, or ask Cloudflare’s documentation: https://developers.cloudflare.com/search/?q=${encodeURIComponent(query)}`), 1;
  const part = (title, list, show) => list.length && say(bold(title), ...list.flatMap((x) => show(x).filter(Boolean).map((l, i) => (i ? `    ${l}` : `  ${l}`))), '');
  part('Errors', r.errors, (e) => [`${bold(e.code)}  ${e.name}`, plain(e.means), `Repair: ${plain(e.repair)}`, dim(`${e.docs}  lesson ${e.lesson}`)]);
  part('Products', r.products, (p) => [`${bold(p.name)}  ${p.is}`, p.want && `Take it if: ${plain(p.want)}`, dim([p.docs, p.lesson && `lesson ${p.lesson}`].filter(Boolean).join('  '))]);
  part(`Facts, checked on ${CHECKED}`, r.facts, (f) => [f.say, dim(f.source)]);
  part('Threats', r.threats, (t) => [`${bold(t.name)}  ${t.short}`, `Do: ${plain(t.do)}`]);
  part('Lessons', r.lessons, (l) => [`${bold(l.id)}  ${l.title}${/[?!]$/.test(l.title) ? '' : '.'} ${l.line}`]);
  part('Words', r.words, (w) => [`${bold(w.word)}  ${plain(w.means)}`]);
  return 0;
}

// --------------------------------------------------------------- threats ---

export async function threatList(args) {
  const o = only(parse(args, { flags: ['json', 'file'] }), ['json', 'file', 'have', 'name']);
  const [id] = o._;
  if (id) {
    const t = threat(id) ?? fail(`There is no threat called ${id}. “antipode threats” shows all of them.`);
    if (o.json) return raw(JSON.stringify(t, null, 1)), 0;
    say(bold(`${t.name}. ${t.short}`), '', plain(t.what), '', `${bold('What is new.')} ${plain(t.now)}`, '', bold('How you notice it'), ...t.signs.map((s) => `  ${plain(s)}`), '', bold('What stands in its way'),
      ...table(LAYERS.filter((l) => t.walls[l.id]).map((l) => [`  ${l.name}`, t.walls[l.id][0] === 2 ? green('stops it') : 'helps', plain(t.walls[l.id][1])])), '', `${bold('Do.')} ${plain(t.do)}`, '', dim([t.owasp.length && `OWASP ${t.owasp.join(', ')}`, `lessons ${t.lessons.join(', ')}`, `page #security-${t.id}`].filter(Boolean).join('  ')));
    return 0;
  }
  const have = o.have ? o.have.split(',') : null;
  for (const h of have ?? []) if (!HAVE.some((x) => x.id === h)) fail(`I do not know “${h}”. A project can have: ${HAVE.map((x) => x.id).join(', ')}.`);
  if (o.file) return raw(threatsFile(have ?? [], { name: o.name })), 0;
  const list = have ? mine(have) : threats;
  if (o.json) return raw(JSON.stringify({ layers: LAYERS, threats: list }, null, 1)), 0;
  for (const [group, title, about] of GROUPS) {
    const l = list.filter((t) => t.group === group);
    if (l.length) say(`${bold(title)}  ${dim(about)}`, ...table(l.map((t) => [`  ${t.id}`, t.name, dim(t.short)])), '');
  }
  say(bold('What a project can have, for --have'), ...table(HAVE.map((h) => [`  ${h.id}`, h.say])), '', 'One in full: antipode threats hints. A page for your project: antipode threats --have login,personal --file > THREATS.md');
  return 0;
}

// ----------------------------------------------------------------- price ---

const METERS = {
  'workers.requests': 'requests to Workers', 'workers.cpu': 'milliseconds of processor time', 'kv.reads': 'reads from KV', 'kv.writes': 'writes, deletes and lists in KV', 'kv.gb': 'gigabytes kept in KV',
  'r2.reads': 'reads from R2', 'r2.writes': 'writes and lists in R2', 'r2.gb': 'gigabytes kept in R2', 'd1.read': 'rows read from D1', 'd1.written': 'rows written to D1', 'd1.gb': 'gigabytes kept in D1',
  'do.requests': 'requests to Durable Objects', 'do.seconds': 'seconds that objects are awake, all together', 'queues.ops': 'operations of Queues: about three for each message', 'workflows.steps': 'steps of Workflows',
  'ai.neurons': 'neurons of Workers AI', 'logs.gb': 'gigabytes of logs', 'vectorize.queried': 'dimensions queried in Vectorize',
};
const NAMES = { 'r2.reads': 'r2.b', 'r2.writes': 'r2.a' };
const SIZE = { k: 1e3, thousand: 1e3, m: 1e6, million: 1e6, b: 1e9, billion: 1e9 };

export async function price(args) {
  const o = only(parse(args, { flags: ['json'] }), ['json']);
  if (!o._.length) return say('What does a month cost? Say how much of what: antipode price workers.requests=10M workers.cpu=40M d1.read=2B r2.gb=500', '', ...table(Object.entries(METERS))), 0;
  const usage = {};
  const stored = {};
  for (const a of o._) {
    const m = /^([\w.]+)=([\d.,_]+) ?(k|m|b|thousand|million|billion)?$/i.exec(a) ?? fail(`I do not understand ${a}. It should look like workers.requests=10M.`);
    if (!METERS[m[1]]) fail(`There is no meter called ${m[1]}. There is ${Object.keys(METERS).join(', ')}.`);
    // In half of the world, 30,5 is thirty and a half. Better ask than be wrong by a factor of ten.
    if (!/^(\d+|\d{1,3}([,_]\d{3})+)(\.\d+)?$/.test(m[2])) fail(`I cannot read the number ${m[2]} in ${a}. Write it with a point for the part behind it, such as 30.5M, and with commas only between thousands, such as 1,000,000.`);
    const n = Number(m[2].replace(/[,_]/g, '')) * (SIZE[m[3]?.toLowerCase()] ?? 1);
    const gb = /^(r2|kv|d1)\.gb$/.exec(m[1]);
    if (gb) stored[gb[1]] = n;
    else usage[NAMES[m[1]] ?? m[1]] = n;
  }
  const b = bill(usage, { stored });
  if (o.json) return raw(JSON.stringify({ ...b, lines: b.lines.map((l) => ({ ...l, source: l.fact && link(fact(l.fact)) })), checked: CHECKED }, null, 1)), 0;
  say(bold(`${dollars(b.total)} a month`), ...money(b), '', `Prices of the paid plan, checked on ${CHECKED}:`, ...[...new Set(b.lines.filter((l) => l.fact).map((l) => link(fact(l.fact))))].map((u) => `  ${u}`), 'Without the zone’s own plan (Free, Pro, Business), taxes, and whatever others charge you.');
  return 0;
}

// ------------------------------------------------------------------ help ---

const HELP = {
  '': `Antipode: learn Cloudflare on a simulated planet, or put your own project on it.

  antipode                        open the page, at http://localhost:4173

Learn
  antipode lesson                 all lessons
  antipode start objects          work on a lesson in your own editor, in the folder my/objects
  antipode check my/objects       is the goal reached? Stuck? hint my/objects, or answer my/objects
  antipode next my/objects        the next step. What you wrote stays, under another name
  antipode find 1101              look up an error, a product, a number, a word
  antipode threats                what can happen to a site today, and what stops it

Try things out
  antipode new seats my/seats     a small project to play with
  antipode run .                  put a Worker project on the planet and see who waits, for what, and why
  antipode stranger .             let somebody try to get in
  antipode price d1.read=2B       what a month costs

More about one of them: antipode help run, help night, help stranger, help honest
Every command that shows data also takes --json. antipode --version says which one this is.

If your terminal does not know the word antipode, type this instead, in the folder of Antipode:
node bin/antipode.mjs lesson. Or type npm link there, once, and the word works everywhere.`,
  run: `antipode run [folder] [--say "…"]… [--night file] [--env name] [--seed file.sql] [--domain name] [--all] [--json]

Reads the project in a folder: wrangler.jsonc, .json or .toml, the code with its packages and TypeScript, static files, migrations or schema.sql, and Terraform files. Then it runs the code in as many cities as the visitors need, with their distances, caches, databases and limits, and says what happened. No account, no network, no cost. The same input always gives the same output.

Who comes, and what goes wrong, is written in sentences. They stand in night.txt in the folder, in another file (--night), or here:

  antipode run . --say "200 people from Europe open /" --say "at 5s, D1 breaks"

  --say       one more sentence, as often as you like
  --night     a file with sentences instead of night.txt. A minus sign reads them from the input
  --env       an environment from the settings, such as staging
  --seed      SQL that fills the tables, after the migrations
  --domain    the name of the site, if it is not in the settings
  --all       every visit, not only the first ones
  --json      visits with their spans, logs, questions to databases, usage, bill. With --full, everything there is

It runs the code of the folder on your computer, like “wrangler dev”. So run your own projects, and not those of strangers. It never opens .env or .dev.vars: a secret gets an invented value.

What can go wrong with it: products that the simulation does not have (it names them), and times. They are estimates from distances and rows, good for “three times slower”, and not for “212 ms”.`,
  stranger: `antipode stranger [folder] [--try /path]… [--form /path]… [--field "/search?q="] [--number "/tickets/{41}"] [--cookie "session=…"] [--json]

A simulated visitor that wants to get in. It reads the page, public lists of names, side doors under workers.dev, test versions and usual addresses, compares the answers and writes everything into a notebook. It only sees what a browser would see. It cannot leave the simulation: there is no way to point it at a real site.

  --try       an address that it should ask for, too
  --form      an address that takes a POST. It learns the form from the complaints
  --field     an address that ends in a search. It sends one apostrophe
  --number    an address with its own number in braces. It tries the next one
  --cookie    how it is logged in, like any other guest. For --number

An open door is a finding. A quiet notebook is no proof: this visitor follows a few plain rules, and has not read your code.`,
  honest: () => ['What is simplified here:', '', ...honest.flatMap(([what, how]) => [bold(what), `  ${plain(how)}`, ''])].join('\n'),
  night: () => ['A night is a text with one sentence in each line. # begins a comment.', '', ...table(SENTENCES), '', 'Times: 300 ms, 5s, 2 min, 1h. Places: cities, or Europe, Asia, Africa, Oceania, North America, South America, everywhere.'].join('\n'),
  price: () => ['antipode price workers.requests=10M workers.cpu=40M d1.read=2B r2.gb=500 [--json]', '', 'One month on the paid plan. Numbers may end in k, M or B. The meters:', '', ...table(Object.entries(METERS))].join('\n'),
};

export async function help(args = []) {
  const topic = HELP[args[0] ?? ''] ?? HELP[''];
  say(typeof topic === 'function' ? topic() : topic);
  return 0;
}

export const commands = { run, stranger, new: make, lesson, lessons: lesson, start, check, hint, answer, next, find, threats: threatList, price, help };
