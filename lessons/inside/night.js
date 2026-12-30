// The night on which somebody is already inside. A plan is a list of things to do,
// and each of them takes minutes. Meanwhile, the stranger does not stand still.

import { visitors } from '../members.js';
import { ACCOUNT, API } from '../../src/sim/account.js';

export const MIN = 60_000;
export const H = 60 * MIN;
export const WALL = 'America/Santiago';
export const PEOPLE = 1200;
const START = '2027-01-19T05:25:00Z'; // a Tuesday, 02:25 in the Atacama
const COMES = 6 * MIN; // 02:31
const HOME = '203.0.113.20'; // the build computer in the cellar
const KEY = { sunday: 'cfat_8sLq0VnTz3KwYb51JmRe', deploy: 'cfat_2dHx6PcUa9GfEi47NoSv' };
const [OLD, NEW] = ['whsec_december', 'whsec_january'];
const EXITS = ['newyork', 'warsaw', 'singapore'];

const members = visitors(PEOPLE);
const mix = (i) => ((i + 1) * 2654435761 % 2 ** 32).toString(16).padStart(8, '0');
const schema = `
CREATE TABLE members (id INTEGER PRIMARY KEY, email TEXT, name TEXT, hash TEXT);
INSERT INTO members (email, name, hash) VALUES ${members.map((m, i) => `('${m.email}', '${m.name}', '${mix(i)}${mix(i + 7)}')`).join(', ')};`;

/** What Tomás can do tonight, and how long it takes him. */
export const TASKS = [
  { id: 'look', say: 'Read the audit log', min: 5 },
  { id: 'keys', say: 'Delete the keys of the stranger', min: 3, after: ['look'] },
  { id: 'roll', say: 'Bring back yesterday’s version of the site', min: 2, after: ['look', 'keys'] },
  { id: 'down', say: 'Close the site for everybody', min: 2 },
  { id: 'wake', say: 'Wake Inés', min: 3 },
  { id: 'secrets', say: 'Change the secret of the payment company', min: 10, after: ['keys', 'roll', 'down'] },
  { id: 'count', say: 'Find out who is affected', min: 10, after: ['look', 'keys', 'roll', 'down'] },
  { id: 'write', say: 'Write to the members', min: 20, after: ['count'] },
];
const TASK = Object.fromEntries(TASKS.map((t) => [t.id, t]));

/** What the stranger puts in our place: the same front page, and a door for itself. */
const MINE = { 'src/index.js': `export default {
  async fetch(request, env) {
    const { pathname, searchParams: q } = new URL(request.url);
    if (pathname !== '/for-me') return new Response('Quieto Observatory. Tonight: the moons of Jupiter.');
    const { results } = await env.DB.prepare('SELECT email, name FROM members LIMIT ?1 OFFSET ?2').bind(Number(q.get('many')), Number(q.get('n'))).all();
    return Response.json({ results, secret: env.PAY_SECRET });
  },
};` };

const TOKENS = [
  { key: 'deploy', name: 'deploy', permissions: ['Workers Scripts Write'], ips: [HOME] },
  { key: 'sunday', name: 'sunday-copy', permissions: ['Workers Scripts Write', 'D1 Write', 'Workers R2 Storage Read', 'DNS Read', 'Account API Tokens Write'] },
];
/** The same key, made for its work and nothing else. */
const SMALL = [TOKENS[0], { key: 'sunday', name: 'sunday-copy', permissions: ['D1 Read'], ips: [HOME] }];

// ------------------------------------------------------------ the stranger ---


/**
 * It has three doors: the key, a second key that it makes with the first, and a
 * program of its own in our place. It reads a few people each minute. When one of
 * its doors closes, it knows that somebody is awake, and takes ten times as much.
 */
export const thief = ({ slow = 10, fast = 100 } = {}) => async (s, w) => {
  const { drill } = w;
  const { planet } = w;
  const one = await s.use(KEY.sunday, { did: 'Try a key that I have had since spring' });
  if (!one.open.length) return;
  const keys = [{ name: 'sunday-copy', secret: KEY.sunday, alive: true, exit: 0 }];
  drill.doors.push({ id: 'one', name: 'the key “sunday-copy”', from: planet.now, to: null });
  const api = (key, path, init = {}) => {
    s.visitor = s.exits[key.exit];
    return s.ask(`${API}/accounts/${ACCOUNT}${path}`, { ...init, body: init.body && JSON.stringify(init.body), headers: { authorization: `Bearer ${key.secret}`, ...(init.body && { 'content-type': 'application/json' }) } });
  };

  const made = await api(keys[0], '/tokens', { method: 'POST', body: { name: 'sunday-copy-2' } });
  keys.unshift({ name: 'sunday-copy-2', secret: made.json().result.value, alive: true, exit: 1 });
  drill.doors.push({ id: 'two', name: 'the key “sunday-copy-2”', from: planet.now, to: null });
  s.write('door', 'Make a second key with the first', '200, and a new key', 'I call it almost like the first. If they find one of them, they will be happy, and stop looking.', made);
  await s.sleep(20_000);

  let ours = null; // the door in our program, while it is open
  const plant = async (again) => {
    const key = keys.find((k) => k.alive);
    const r = await api(key, '/workers/scripts/quieto', { method: 'PUT', body: { files: MINE } });
    if (r.status !== 200) return;
    ours = { id: 'three', name: 'its own program in our place', from: planet.now, to: null };
    drill.doors.push(ours);
    s.write('door', again ? 'Put my program there again' : 'Put my own program in the place of theirs', '200, deployed everywhere', again ? 'They have cleaned the kitchen. But I still have a key to the house.' : 'The front page looks the same. And there is a door in it that only I know. Now I need no key at all.', r);
    if (again) drill.story.push({ at: planet.now, bad: true, say: 'The stranger still has a key. It brings its own program back.' });
  };
  await plant();
  await s.sleep(20_000);

  let got = 0;
  let pace = slow;
  const run = (why) => {
    if (pace === fast) return;
    pace = fast;
    if (fast > slow && got < PEOPLE) {
      s.write('clue', 'Look if all my doors are still open', why, 'Somebody is awake. So there is no reason to be quiet any more.');
      drill.story.push({ at: planet.now, bad: true, say: `The stranger notices: ${why}. It stops being careful, and takes ${fast} people a minute.` });
    }
  };
  for (let round = 0; planet.now < drill.end; round++) {
    s.visitor = s.exits[2];
    const p = await s.ask(`/for-me?many=0&n=0`);
    const inside = p.status === 200 && p.json()?.secret;
    if (inside) drill.knows.add(inside);
    if (!inside && ours && !ours.to) (ours.to = planet.now, (ours = null), run('its program is gone'));
    for (const k of keys.filter((x) => x.alive)) {
      const v = await api(k, '/tokens/verify');
      if (v.status !== 200) {
        k.alive = false;
        run(`the key “${k.name}” is dead`);
      }
    }
    const key = keys.find((k) => k.alive);
    if (!inside && key) await plant(true);
    if (got < PEOPLE && (key || inside)) {
      const n = Math.min(pace, PEOPLE - got);
      const r = key
        ? await api(key, '/d1/database/quieto/query', { method: 'POST', body: { sql: `SELECT email, name, hash FROM members LIMIT ${n} OFFSET ${got}` } })
        : await s.ask(`/for-me?many=${n}&n=${got}`);
      if (r.status === 200) {
        s.take(s.worth(r));
        got += n;
        if (round === 0) s.write('loot', `Read the first ${n} members`, `200, ${n} people`, n < PEOPLE ? 'Ten a minute. A thousand at once would be a line in a list that somebody looks at.' : 'All of them, in one question. It took less than a second.', r);
        if (got === PEOPLE && n < PEOPLE) {
          s.write('loot', 'Read the last members', `all ${PEOPLE.toLocaleString('en')}`, 'That was the whole list.', r);
          drill.story.push({ at: planet.now, bad: true, say: 'The stranger has the whole list.' });
        }
      }
    } else if (!key && !inside) {
      s.write('wall', 'Try every door that I had', '401, 401, 404', got < PEOPLE ? `They have closed all of them. I have ${got} people, and not ${PEOPLE.toLocaleString('en')}.` : 'They have closed all of them. It does not matter. I have everything.', p);
      drill.story.push({ at: planet.now, good: true, say: 'The stranger tries all of its doors, and finds none.' });
      return;
    }
    await s.sleep(MIN - (planet.now % MIN) + 5000);
  }
};

// ------------------------------------------------------------ the people ---

/** Two people at most, one list. Everybody takes the next thing that is not done yet. */
const work = async (w, plan) => {
  const { drill, planet, account, runtime, zone } = w;
  const queue = [...plan];
  const busy = new Map();
  const others = [];
  const tell = (say, more) => drill.story.push({ at: planet.now, say, ...more });
  const alive = () => account.tokens.filter((t) => !t.gone && t.name !== 'deploy');
  const site = () => runtime.workers.get('quieto');
  const live = () => site().traffic[0].version;
  const foreign = () => live().files['src/index.js'] === MINE['src/index.js'];
  const open = () => zone.closed && (zone.closed = false, w.edge.rules.http_request_firewall_custom = [], drill.closed.at(-1).to = planet.now, tell('The site is open again.'));
  const DO = {
    look() {
      drill.known = true;
      tell(`The log knows: ${alive().length === 1 ? 'one key' : 'two keys, not one'}${foreign() ? ', and a program that is not ours' : ''}.`, { good: true });
    },
    keys(who) {
      const mine = drill.known ? alive() : alive().filter((t) => t.name === 'sunday-copy');
      for (const t of mine) {
        account.revoke(t.name, who);
        const d = drill.doors.find((x) => x.name.includes(`“${t.name}”`));
        d.to = planet.now;
      }
      if (mine.length) tell(mine.length > 1 ? 'Both keys are dead, in the same minute.' : `The key “${mine[0].name}” is dead.${drill.known ? '' : ' He knows of no other.'}`, { good: mine.length > 1 });
    },
    roll() {
      w.rollback('quieto', 1);
      const d = drill.doors.find((x) => x.id === 'three' && !x.to);
      if (d) d.to = planet.now;
      const back = drill.changed && live().secrets.PAY_SECRET === OLD;
      tell(back ? 'Yesterday’s version is back. And with it, yesterday’s secret.' : 'Yesterday’s version of the site is back.', { good: !back, bad: back });
      open();
    },
    down() {
      zone.closed = true;
      (w.edge.rules.http_request_firewall_custom ??= []).push({ action: 'block', n: 1, expression: 'true', test: () => true });
      drill.closed.push({ from: planet.now, to: null });
      tell('A rule in the firewall closes the site for everybody.');
    },
    wake() {
      tell('Inés is there. From now on, there are four hands.', { good: true });
      others.push(hands('Inés'));
    },
    secrets() {
      drill.changed = true;
      const v = live();
      runtime.deploy('quieto', { files: v.files, config: v.config, secrets: { PAY_SECRET: NEW }, tag: 'new secret' });
      tell(foreign() ? 'The payment company has a new secret. And the program of the stranger has it, too.' : 'The payment company has a new secret. The old one is worth nothing.', { good: !foreign(), bad: foreign() });
    },
    count() {
      drill.count = { at: planet.now, n: w.stranger.people.size };
      tell(`They have counted: ${drill.count.n.toLocaleString('en')} people are affected.`, { good: true });
    },
    write() {
      drill.letter = { at: planet.now, n: drill.count?.n ?? null };
      tell(drill.letter.n === null ? 'A letter goes out: “Something has happened. We do not know if it concerns you.”' : `A letter goes out to ${drill.letter.n.toLocaleString('en')} people.`);
    },
  };
  const hands = async (who) => {
    while (queue.length) {
      const t = TASK[queue.shift()];
      const before = (t.after ?? []).map((x) => busy.get(x)).filter(Boolean);
      const job = (async () => {
        await Promise.all(before);
        const from = planet.now;
        const entry = { id: t.id, n: plan.indexOf(t.id) + 1, who, say: t.say, from, to: from + t.min * MIN };
        drill.tasks.push(entry);
        await planet.sleep(t.min * MIN);
        DO[t.id](who);
      })();
      busy.set(t.id, job);
      await job;
    }
  };
  await hands('Tomás');
  await Promise.all(others);
};

// ------------------------------------------------------------- the scenes ---

const zone = (small) => ({ tokens: small ? SMALL : TOKENS });
const world = (small) => ({
  resources: { d1: { quieto: { location: 'wnam', schema } }, r2: { archive: { files: {} } } },
  zone: zone(small), account: { secrets: KEY, home: HOME }, secrets: { PAY_SECRET: OLD },
});

/** One night, with a plan. `alarm` is the number of minutes after which somebody notices. */
export const night = (plan, { slow, fast, alarm = 10, small = false } = {}) => {
  const end = Math.max(44, 6 + alarm + 4 + plan.reduce((n, id) => n + TASK[id].min, 0) + 6) * MIN;
  const ring = COMES + alarm * MIN;
  const drill = { doors: [], tasks: [], story: [], closed: [], knows: new Set(), people: PEOPLE, end: end - 2 * MIN, ring, begin: ring + 4 * MIN, from: COMES };
  return {
    start: START, for: end, ...world(small),
    people: Array.from({ length: 32 }, (_, i) => ({ from: ['lisbon', 'santiago', 'tokyo', 'madrid'][i % 4], name: 'a visitor', at: 30_000 + i * 3 * MIN, browser: false })),
    during: [
      { at: 0, do: (w) => void (w.drill = drill) },
      { at: ring, do: () => void drill.story.push({ at: ring, say: 'The watchman rings: a new version of the site, and nobody of us has brought one.' }) },
      { at: ring + 4 * MIN, do: (w) => work(w, plan) },
    ],
    stranger: { at: COMES, plan: thief({ slow, fast }), exits: EXITS.slice(1), agent: 'python-requests/2.32' },
    collect: (w) => {
      const bag = w.stranger.bag.map((b) => [b.at, b.people]);
      const secret = w.runtime.workers.get('quieto').traffic[0].version.secrets.PAY_SECRET;
      const { knows, known, changed, ...d } = drill;
      return { drill: { ...d, bag, lost: w.stranger.people.size, inside: drill.doors.filter((x) => !x.to), stolen: knows.has(secret), changed: Boolean(changed), secret: secret === OLD ? 'old' : 'new', done: Math.max(0, ...drill.tasks.map((t) => t.to)) } };
    },
  };
};

/** Two days in the audit log: our own work, and fourteen minutes of somebody else. */
export const book = () => {
  const start = '2027-01-17T06:30:00Z'; // Sunday, 03:30
  const at = (day, clock) => {
    const [h, m] = clock.split(':').map(Number);
    return (day * 24 + h) * H + m * MIN - 3.5 * H;
  };
  const drill = { doors: [], tasks: [], story: [], closed: [], knows: new Set(), people: PEOPLE, end: at(2, '02:45') };
  const cellar = (when, key, calls) => ({
    from: 'santiago', name: 'The build computer', ip: HOME, at: when, browser: false, agent: 'wrangler/4.177.0',
    do: async (v) => {
      for (const [path, init = {}] of calls) {
        await v.fetch(`${API}/accounts/${ACCOUNT}${path}`, { ...init, body: init.body && JSON.stringify(init.body), headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' } });
        await v.sleep(2000);
      }
    },
  });
  const dash = (when, email, ip, line) => ({ at: when, do: (w) => w.account.write({ method: 'POST', uri: '/', ...line }, { context: 'dash', email, ip }) });
  return {
    start, for: at(2, '02:46'), ...world(),
    people: [
      cellar(at(0, '04:00'), KEY.sunday, [['/d1/database'], ['/d1/database/quieto/query', { method: 'POST', body: { sql: 'SELECT email, name, hash FROM members' } }], ['/r2/buckets']]),
      cellar(at(1, '23:10'), KEY.deploy, [['/workers/scripts'], ['/workers/scripts/quieto', { method: 'PUT', body: { tag: 'evening' } }]]),
      cellar(at(2, '00:20'), KEY.deploy, [['/workers/scripts/quieto', { method: 'PUT', body: { tag: 'a new picture' } }]]),
    ],
    during: [
      { at: 0, do: (w) => void (w.drill = drill) },
      dash(at(1, '10:12'), 'tomas@quieto.example', HOME, { type: 'update', what: 'Change a DNS record', product: 'dns', id: 'archive' }),
      dash(at(1, '16:40'), 'lucia@quieto.example', HOME, { type: 'view', what: 'Look at the firewall events', product: 'firewall', id: '*' }),
      dash(at(1, '21:15'), 'ines@quieto.example', '198.51.100.77', { type: 'login', what: 'Log in', product: 'dash', id: 'ines' }),
      dash(at(1, '21:18'), 'ines@quieto.example', '198.51.100.77', { type: 'view', what: 'Look at the bill', product: 'billing', id: '*' }),
    ],
    stranger: { at: at(2, '02:31'), plan: thief(), exits: EXITS.slice(1), agent: 'python-requests/2.32' },
  };
};
export const MIDNIGHT = 44.5 * H; // from Sunday 03:30 to Tuesday 00:00
