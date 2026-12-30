// A folder and a night go in, and what happened comes out. The page has the same
// thing in src/content/playground.js, for files that somebody types into a browser.

import { run } from '../sim/run.js';
import { night } from '../sim/night.js';
import { ConfigError } from '../sim/config.js';
import { FIRST, COMMON } from '../sim/stranger.js';
import { reading } from '../content/playground.js';
import { readFolder, nodeParts } from './folder.js';

const DEFAULT = '10 people from everywhere open /';

/** Put a folder on the planet. `night` is the text of a night, `say` are more sentences for it. */
export async function prepare(folder, { night: words, say = [], database, ...options } = {}) {
  const f = await readFolder(folder, options);
  const notes = [...f.notes];
  const own = words ?? f.files['night.txt'];
  const text = [own ?? (say.length ? '' : DEFAULT), ...say].filter(Boolean).join('\n');
  if (own === undefined && !say.length) notes.push(`There is no night.txt, so I took “${DEFAULT}”. Say more with --say, or write a night.txt. “lenticular help night” shows what can happen in one.`);
  const scene = night(text);
  const { resources } = scene;

  // Tables come from the folder, and where they stand from the night.
  for (const [name, d] of Object.entries(f.resources.d1 ?? {})) (resources.d1 ??= {})[name] = { ...d, location: scene.database ?? database ?? 'enam' };
  if (f.config?.d1_databases && !scene.database) notes.push('D1 stands in Eastern North America. Say “the database stands in Western Europe” if yours does not.');
  if (f.config?.hyperdrive) notes.push('Behind Hyperdrive, the simulation knows only Client from the package pg, with an empty Postgres.');
  for (const host of f.calls ?? []) {
    if (resources.internet?.[host] || host === f.zone.name || host.endsWith(`.${f.zone.name}`)) continue;
    (resources.internet ??= {})[host] = { at: 'IAD', ms: 200, handle: null };
    notes.push(`Your Worker calls ${host}. I play it: 200 ms, and the answer is “ok”. Better: “there is a service at ${host} that needs 200 ms and answers {…}”.`);
  }
  resources.packages = await nodeParts(f.files);
  const { visits, last, database: _, zone, ...rest } = scene;
  return { folder: f, notes, text, scene: { seed: 5, ...rest, resources, files: f.files, assets: f.assets, secrets: f.secrets, variables: f.variables, zone: { ...zone, ...f.zone } } };
}

export async function runFolder(folder, options) {
  let p;
  try {
    p = await prepare(folder, options);
  } catch (e) {
    if (e instanceof ConfigError) return { ok: false, mistake: { message: e.message, file: e.file, line: e.line }, notes: [] };
    throw e;
  }
  const report = await run(p.scene);
  if (!report.ok) return { ...report, notes: p.notes };
  return { ok: true, report, ...reading(report), notes: p.notes, name: p.folder.config?.name ?? p.folder.zone.name, night: p.text };
}

// ------------------------------------------------------------ the stranger ---

const TESTS = Array.from({ length: 20 }, (_, i) => `pr-${i + 1}`);

/**
 * A visit from somebody who wants to get in. It knows nothing but the name of the
 * site, and what you tell it here:
 *   tries   more addresses to ask for            forms   addresses that take a POST
 *   field   an address that ends in a search     number  an address with its own number, /tickets/{41}
 *   cookie  how it is logged in, as a guest like all others
 */
export async function visit(folder, { tries = [], forms = [], field, number, cookie, ...options } = {}) {
  let p;
  try {
    p = await prepare(folder, { ...options, say: options.say ?? (options.night ? [] : ['1 person from Lisbon opens /']) });
  } catch (e) {
    if (e instanceof ConfigError) return { ok: false, mistake: { message: e.message, file: e.file, line: e.line }, notes: [] };
    throw e;
  }
  const worker = p.folder.config?.name;
  const report = await run({
    ...p.scene, previews: worker ? [{ name: 'pr-7' }] : [],
    stranger: { at: 2000, name: 'The stranger', plan: campaign({ worker, tries, forms, field, number, cookie, zone: p.folder.zone.front ?? p.folder.zone.name }) },
  });
  if (!report.ok) return { ...report, notes: p.notes };
  return { ok: true, report, ...reading(report), notes: p.notes, name: worker ?? p.folder.zone.name };
}

const campaign = ({ worker, tries, forms, field, number, cookie, zone }) => async (s) => {
  const login = () => {
    for (const c of cookie?.split(/;\s*/) ?? []) s.visitor.cookies.set(c.slice(0, c.indexOf('=')), c.slice(c.indexOf('=') + 1));
  };
  await s.read('/');
  const hosts = (await s.lists()).filter((n) => !n.startsWith('*') && n !== zone);
  await s.names(FIRST);
  await s.links();
  await s.baseline();
  const doors = await s.guess(zone, [...new Set([...tries, ...COMMON])]);
  for (const h of hosts) await s.guess(h, [...new Set(['/', ...tries, ...COMMON])]);
  if (worker) {
    const side = await s.sides([worker, 'app', 'site', 'web', 'www', 'main', 'prod', 'api'], 'Try the name of the program, and a few others, under workers.dev');
    const tests = await s.sides(TESTS.map((t) => `${t}-${worker}`), `Count through the test versions: pr-1-${worker}, pr-2-${worker}…`);
    const locked = [...doors.filter((d) => [301, 302, 401, 403].includes(d.status)).map((d) => d.path), '/'];
    for (const x of [...side, ...tests].slice(0, 2)) {
      const [, b] = await s.twin(locked[0], zone, x.host);
      if (b.status < 300) s.judge(b, { did: `Read ${locked[0]} at ${x.host.split('.')[0]}` });
    }
  }
  for (const f of forms) await s.shape(f, { most: 10 });
  if (field) {
    const a = await s.ask(`${field}${encodeURIComponent("Saturn'")}`);
    const broke = a.status >= 500;
    s.door(a.host, a.path, broke ? 'open' : a.wall ? 'ajar' : 'locked', broke ? 'takes my words for its own' : a.wall ? 'only the firewall holds it' : 'my words are only words');
    s.write(broke ? 'door' : a.wall ? 'clue' : 'nothing', `Search for Saturn', with an apostrophe`, `${a.status}, “${a.text.replace(/\s+/g, ' ').slice(0, 80)}”`, broke ? 'It fell over one single apostrophe. So my words end up in the middle of its own question to the database, and I can go on writing it.' : a.wall ? 'Somebody in front of the house knows this trick. Does the house?' : 'It looks for a word with an apostrophe in it. My words are only words here.', a);
    await s.sleep(s.think);
  }
  if (number) {
    login();
    const m = /^(.*)\{(\d+)\}(.*)$/.exec(number);
    if (m) await s.walk((id) => `${m[1]}${id}${m[3]}`, { from: Number(m[2]), n: 60, what: 'record' });
  }
};
