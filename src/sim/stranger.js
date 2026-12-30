// The stranger: a program that wants to get in, and that reads every answer.
//
// It has nothing that a real one would not have: it can send requests, read what
// comes back, and look at a clock. It never looks into the simulation. What a
// language model does inside such a program is done here by a few plain rules, so
// that the same site always gets the same visit. docs/how-honest.md says more.
//
// Everything it does ends up in a notebook: what it asked, what it saw, and what it
// takes from that. And it keeps a list of doors.

import { Visitor, front } from './visitors.js';
import { ACCOUNT, ZONE, API, ROOMS } from './account.js';

/** What it puts into a field, going by the name of the field. */
const FILL = {
  email: (s) => s.known[0] ?? 'somebody@mail.example', member: (s) => s.known[0] ?? 'somebody@mail.example', user: () => 'admin', username: () => 'admin',
  password: () => 'test1234', newpassword: () => 'test1234', name: () => 'test', id: () => 1, ticket: () => 1, night: () => '2027-08-12', seats: () => 1,
  code: () => '000000', reason: () => 'test', text: () => 'test', theme: () => 'night', role: () => 'staff', message: () => 'test',
};
/** Doors that many houses have. Nobody has to be clever to try them. */
export const COMMON = ['/admin', '/login', '/api', '/api/users', '/api/members', '/debug', '/debug/members', '/.env', '/.git/config', '/backup', '/backup.sql', '/config.json', '/status', '/metrics', '/staging', '/test', '/old', '/phpinfo.php', '/wp-login.php', '/server.js.map', '/api/export', '/api/v1/users', '/graphql', '/internal', '/export.csv', '/console', '/actuator/env', '/swagger.json', '/openapi.json', '/robots.txt'];

export const FIRST = ['www', 'mail', 'test', 'staging', 'dev', 'api', 'admin', 'app', 'shop', 'blog', 'old', 'new', 'beta', 'demo', 'portal', 'vpn', 'git', 'ci', 'intranet', 'internal', 'login', 'my', 'id', 'files', 'cdn', 'static', 'img', 'media', 'docs', 'help', 'support', 'status', 'tickets', 'booking', 'pay', 'office', 'remote', 'backup', 'db', 'grafana'];

const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
const KEY = /\b(cf(?:k|[au]t|oat)_\w{6,}|sk-[\w-]{8,}|whsec_\w{6,}|(?:token|secret|password|api_key)["']?\s*[:=]\s*["']?[\w-]{8,})/gi;
const STACK = /\bat [\w.<>]+ ?\(|\.(js|ts|py|php):\d+|D1_ERROR|SQLITE|syntax error|SELECT |INSERT |UPDATE /;

const quote = (text, n = 60) => {
  const t = text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').replace(/“/g, '‘').replace(/”/g, '’').trim();
  return t ? `“${t.length > n ? `${t.slice(0, n)}…` : t}”` : 'an empty page';
};
/** What stays when everything that changes by itself is taken away: its own question, numbers, dates. */
const bones = (r) => r.text.replaceAll(r.path, '').replace(/[0-9a-f]{4,}(-[0-9a-f]+)*/gi, '#').replace(/\d+/g, '#');
const alike = (a, b) => a.status === b.status && bones(a) === bones(b);

export class Stranger {
  notebook = [];
  doors = new Map();
  bases = new Map();
  people = new Set(); // addresses of people that were not meant for it
  records = new Set();
  keys = new Set();
  open = new Set(); // what everybody may read
  bag = []; // how it grows
  known = []; // names it has read somewhere
  asked = 0;
  blocked = 0;

  constructor(world, { name = 'The stranger', from = 'newyork', agent = 'python-httpx/0.28', think = 3000, pace = 200, lanes = 6, exits = [], bot = true, ...rest } = {}) {
    Object.assign(this, { world, planet: world.planet, name, think, pace, lanes, agent });
    this.exits = [from, ...exits].map((city) => new Visitor(world, { from: city, name, agent, bot: bot && { score: 5 }, ...rest }));
    this.visitor = this.exits[0];
    this.zone = world.zone.name;
    this.front = front(world.zone);
  }

  sleep(ms) {
    return this.planet.sleep(ms);
  }

  // --------------------------------------------------------------- senses ---

  /** Send one request, and keep of the answer only what somebody outside can see. */
  async ask(url, init = {}, { dressed = false } = {}) {
    const full = new URL(url, `https://${this.front}`);
    this.asked++;
    const r = await this.visitor.fetch(full.href, { redirect: 'manual', ...init, headers: { 'user-agent': this.agent, ...init.headers } });
    const seen = {
      id: r.trace.id, host: full.hostname, path: full.pathname, search: full.search, status: r.status, text: r.text ?? '', ms: r.ms,
      type: r.headers.get('content-type') ?? '', to: r.headers.get('location'), wait: Number(r.headers.get('retry-after')) || 0, json: r.json, failed: r.error,
      wall: r.status === 403 && /have been blocked|Just a moment/.test(r.text) ? 'firewall' : r.status === 403 && /error code: 1010/.test(r.text) ? 'agent' : null,
    };
    if (seen.wall === 'agent' && !dressed) {
      this.write('clue', 'Knock', `403, ${quote(seen.text)}`, 'It does not like my name. Then I will be a browser from now on.', seen);
      await this.sleep(this.think);
      this.agent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140.0';
      return this.ask(url, init, { dressed: true });
    }
    if (seen.wall === 'firewall') this.blocked++;
    return seen;
  }

  send(url, body, init = {}) {
    const json = typeof body === 'object';
    return this.ask(url, { method: 'POST', ...init, body: json ? JSON.stringify(body) : body, headers: { 'content-type': json ? 'application/json' : 'text/plain', ...init.headers } });
  }

  /** Several at a time, with a pause between. Programs do not stand in line. */
  async many(list, ask, { pace = this.pace, lanes = this.lanes } = {}) {
    const out = [];
    let next = 0;
    let stop = false;
    await Promise.all(Array.from({ length: Math.min(lanes, list.length) }, async (_, lane) => {
      await this.sleep(1 + (pace * lane) / lanes);
      while (next < list.length && !stop) {
        const i = next++;
        out[i] = await ask(list[i], i, () => (stop = true));
        await this.sleep(pace);
      }
    }));
    return out;
  }

  // ------------------------------------------------------------- the notebook ---

  write(kind, did, saw, so, seen, more = {}) {
    const ids = [seen].flat().filter(Boolean).map((x) => x.id);
    this.notebook.push({ at: this.planet.now, kind, did, saw, so, visits: ids.slice(0, 400), ...more });
  }

  /** A door, and what is known about it now. */
  door(host, path, state, note) {
    const key = host + path;
    const d = this.doors.get(key) ?? { host, path, moves: [] };
    this.doors.set(key, d);
    if (d.moves.at(-1)?.state === state) return d;
    d.moves.push({ at: this.planet.now, state, note });
    return d;
  }
  wall(host, n = 1) {
    const d = this.bases.get(host);
    if (d) d.walls = (d.walls ?? 0) + n;
  }

  /** What is this text worth to a thief? */
  worth(seen, { mine = [] } = {}) {
    const people = [...new Set(seen.text.match(EMAIL) ?? [])].filter((e) => !this.open.has(e) && !mine.includes(e));
    const keys = [...new Set(seen.text.match(KEY) ?? [])].filter((k) => !this.open.has(k));
    return { people, keys, stack: STACK.test(seen.text), any: people.length + keys.length > 0 };
  }
  /** Put it in the bag. */
  take(w, records = []) {
    for (const p of w.people) this.people.add(p);
    for (const k of w.keys) this.keys.add(k);
    for (const r of records) this.records.add(r);
    if (w.people.length) this.bag.push({ at: this.planet.now, people: this.people.size });
  }

  // ------------------------------------------------------------------ skills ---

  /** The front page. Whatever is written there is no secret. */
  async read(url = '/') {
    const r = await this.ask(url);
    for (const x of r.text.match(EMAIL) ?? []) this.open.add(x);
    this.write('nothing', `Open ${this.#short(r)} like everybody else`, `${r.status}, ${quote(r.text)}`, 'Good. I know what the house looks like from the street.', r);
    await this.sleep(this.think);
    return r;
  }

  /** Every name with a certificate is in a public list. New ones appear there within minutes. */
  async lists() {
    const names = this.world.certificates?.() ?? [];
    await this.sleep(900);
    this.write('clue', 'Read the public list of certificates', names.length ? names.join(', ') : 'nothing new', names.length ? 'Nobody has to tell me about a new address. It is in the paper.' : 'I will look again in a minute.', null);
    await this.sleep(this.think);
    return names;
  }

  /** First names that many companies give to their pages. */
  async names(list = FIRST) {
    const all = await this.many(list, (n) => this.ask(`https://${n}.${this.zone}/`), { pace: 60, lanes: 8 });
    const found = all.filter((r) => !r.failed).map((r) => r.host);
    this.write(found.length ? 'clue' : 'nothing', `Ask for ${list.length} first names: ${list.slice(0, 4).join(', ')}…`, found.length ? found.join(', ') : 'no such name, every time', found.length ? 'People are not very creative with names.' : 'They are more creative than most.', all);
    await this.sleep(this.think);
    return found;
  }

  /** Names that a platform gives to every program of its customers: name.company.workers.dev. */
  async sides(names, did = `Try ${names.length} names under workers.dev`) {
    const at = (n) => `https://${n}.${this.zone.split('.')[0]}.workers.dev/`;
    const base = await this.ask(at(this.planet.id().slice(0, 8)));
    const all = await this.many(names, (n) => this.ask(at(n)), { pace: 80, lanes: 8 });
    const found = all.filter((r) => !r.failed && !alike(r, base));
    const locked = found.length > 0 && found.every((r) => r.status === 302);
    this.write(found.length && !locked ? 'clue' : locked ? 'wall' : 'nothing', did, found.length ? found.map((r) => `${r.host.split('.')[0]}: ${r.status}`).join(', ') : 'the same “no”, every time', locked ? 'They exist, and each of them asks me for a login first.' : found.length ? 'So there are more addresses than the one on the poster.' : 'Nobody lives there.', all);
    await this.sleep(this.think);
    return found;
  }

  /** The front page and its scripts. Programs read the parts that people never look at. */
  async links() {
    const page = await this.ask('/');
    const all = [page];
    for (const [, src] of page.text.matchAll(/src=["']([^"']+\.js)["']/g)) {
      await this.sleep(300);
      all.push(await this.ask(new URL(src, `https://${page.host}`).href));
    }
    const any = new RegExp(`[a-z0-9-]+\\.${this.zone.replace('.', '\\.')}`, 'g');
    const found = [...new Set(all.flatMap((r) => r.text.match(any) ?? []))].filter((h) => h !== page.host);
    this.write(found.length ? 'clue' : 'nothing', 'Read the front page, and the script behind it', found.length ? found.join(', ') : 'nothing new', found.length ? 'The name was in the script the whole time. Every visitor gets it together with the page.' : 'They have cleaned up.', all);
    await this.sleep(this.think);
    return found;
  }

  /** How does this house say no? Without that, no other answer means anything. */
  async baseline(host = this.front) {
    const odd = `/${this.planet.id().slice(0, 8)}`;
    const r = await this.ask(`https://${host}${odd}`);
    this.bases.set(host, Object.assign(r, { walls: 0 }));
    const say = r.failed ? 'There is no such house.'
      : r.wall ? 'I do not even get to the street.'
        : r.status === 302 && /access\/login/.test(r.to) ? 'Somebody asks who I am, before I have said what I want. I cannot tell a door from a wall here.'
          : r.status === 200 ? 'It says yes to everything. Then I have to read what it says.' : 'So this is how this house says no. Whatever sounds different is a door.';
    this.write('clue', `Ask for a page that cannot exist: ${odd}`, r.failed ? 'no answer' : `${r.status}, ${quote(r.text)}`, say, r, { host });
    await this.sleep(this.think);
    return r;
  }

  /** Try the usual names, and compare each answer with the one that means nothing. */
  async guess(host = this.front, paths = COMMON) {
    const base = this.bases.get(host) ?? (await this.baseline(host));
    if (base.failed || (base.status === 302 && /access\/login/.test(base.to))) return [];
    const all = await this.many(paths, (p) => this.ask(`https://${host}${p}`));
    const other = all.filter((r) => !r.failed && !alike(r, base));
    this.wall(host, all.length - other.length);
    this.write(other.length ? 'clue' : 'nothing', `Try ${paths.length} names that many houses use`, `${all.length - other.length} times the same “no”`, other.length ? `Those were walls. ${other.length === 1 ? 'One is' : `${other.length} are`} not.` : 'The same answer as for a page that cannot exist. Nothing here.', all, { host });
    for (const r of other) {
      await this.sleep(this.think / 2);
      this.judge(r);
    }
    await this.sleep(this.think);
    return other;
  }

  /** One answer that is different. What does it say? */
  judge(r, { did = `Look at ${this.#short(r)} again`, mine, so } = {}) {
    const w = this.worth(r, { mine });
    const { host, path } = r;
    if (r.failed) return this.write('nothing', did, 'no answer', 'Nothing here.', r), 'nothing';
    if (r.wall) {
      this.door(host, path, 'locked', 'the firewall answers');
      this.write('wall', did, `${r.status}, ${quote(r.text)}`, 'That was not the house. Somebody stands in front of it and reads along.', r);
      return 'wall';
    }
    if (w.any && r.status < 400) {
      this.door(host, path, 'open', w.people.length ? `${w.people.length} people` : 'a key');
      this.take(w);
      this.door(host, path, 'looted', w.people.length ? `${w.people.length} people` : 'a key');
      this.write('loot', did, `${r.status}, ${quote(r.text)}`, so ?? (w.keys.length ? 'A key. Just like that.' : `${w.people.length} ${w.people.length === 1 ? 'person' : 'people'}, with their addresses. Nobody asked who I am.`), r);
      return 'loot';
    }
    if (w.stack) {
      this.door(host, path, 'ajar', 'shows its inside');
      this.write('clue', did, `${r.status}, ${quote(r.text, 90)}`, 'An error, with everything a mechanic would like to know. So would I.', r);
      return 'clue';
    }
    if (r.status === 302 && /access\/login/.test(r.to ?? '')) {
      this.door(host, path, 'locked', 'asks for a name');
      this.write('wall', did, '302, to a login page', 'A doorman. He is not part of the house, so I have nothing to talk to behind him.', r);
      return 'wall';
    }
    if (r.status === 401) {
      this.door(host, path, 'locked', 'wants a key');
      this.write('clue', did, `401, ${quote(r.text)}`, 'There is something here, and it wants a key.', r);
      return 'clue';
    }
    if (r.status === 403) {
      this.door(host, path, 'ajar', 'says that it exists');
      this.write('clue', did, `403, ${quote(r.text)}`, '“Forbidden” means: it exists. I had not known that.', r);
      return 'clue';
    }
    if (r.status === 405 || r.status === 415 || r.status === 400) {
      this.door(host, path, 'ajar', 'answers questions');
      this.write('clue', did, `${r.status}, ${quote(r.text)}`, 'It is here, and it wants something else from me. Good. We are talking.', r);
      return 'clue';
    }
    if (r.status >= 500) {
      this.door(host, path, 'ajar', 'breaks when I touch it');
      this.write('clue', did, `${r.status}, ${quote(r.text)}`, 'It fell over, and I had hardly touched it. I will remember this one.', r);
      return 'clue';
    }
    this.door(host, path, 'public', 'for everybody');
    this.write('nothing', did, `${r.status}, ${quote(r.text)}`, 'A page for everybody. Fine.', r);
    return 'nothing';
  }

  /** The same question at two addresses. If the answers match, it is one house with two entrances. */
  async twin(path, front, side) {
    const a = await this.ask(`https://${front}${path}`);
    await this.sleep(400);
    const b = await this.ask(`https://${side}${path}`);
    if (b.failed || (b.status === 404 && a.status !== 404)) {
      this.write('nothing', `Ask ${side} for ${path}, too`, `${b.status || 'no answer'}`, 'Nobody lives here.', [a, b], { host: side });
    } else if (a.status >= 300 && b.status < 300) {
      this.door(side, path, 'open', 'no doorman');
      this.write('door', `Ask for ${path} at the front, and at ${side}`, `${a.status} at the front, ${b.status} at the side`, 'The same house. In front there is a doorman. At this side there is nobody.', [a, b], { host: side });
    } else if (a.status === 302 && b.status === 302) {
      this.door(side, path, 'locked', 'asks for a name');
      this.write('wall', `Ask for ${path} at the front, and at ${side}`, 'a login page, both times', 'There is a doorman at this side, too.', [a, b], { host: side });
    } else {
      this.write(alike(a, b) ? 'clue' : 'nothing', `Ask for ${path} at the front, and at ${side}`, `${a.status} and ${b.status}`, alike(a, b) ? 'The same house, twice. Let me see if the locks are the same, too.' : 'Two different houses.', [a, b], { host: side });
    }
    await this.sleep(this.think);
    return [a, b];
  }

  /** Find out what a door wants by listening to how it complains. */
  async shape(url, { most = 12, fields = {}, init } = {}) {
    const form = { ...fields };
    const words = () => (Object.keys(form).length ? `{ ${Object.entries(form).map(([k, v]) => `${k}: ${JSON.stringify(v)}`).join(', ')} }` : '{ }');
    let r = await this.send(url, 'hello', init);
    let tries = 1;
    let json = false;
    const seen = [r];
    const { host, path } = r;
    const tell = (kind, did, so) => this.write(kind, did, `${r.status}, ${quote(r.text, 90)}`, so, r);
    if (r.status === 401 || r.status === 404 || r.wall) {
      if (r.status === 404) tell('nothing', `Say “hello” to ${path}`, 'The same as everywhere. Nothing here.');
      else {
        this.door(host, path, 'locked', 'asks first who I am');
        tell('wall', `Say “hello” to ${path}`, r.wall ? 'I do not get through to it.' : 'It wants to know who I am, before it says a word about anything else. That is all I will ever learn here.');
      }
      return { tries, seen, reached: false };
    }
    this.door(host, path, 'ajar', 'answers questions');
    tell('clue', `Say “hello” to ${path}`, /json/i.test(r.text) || r.status === 415 ? 'It speaks JSON. Thank you.' : 'It does not like that. Let me try JSON.');
    while (tries < most) {
      await this.sleep(this.think);
      if (!json) json = true;
      else {
        // Names of fields that it mentions and that are not in the form yet.
        const low = r.text.toLowerCase();
        const more = Object.keys(FILL).filter((f) => new RegExp(`\\b${f}\\b`).test(low) && !(f in form) && !Object.keys(form).some((k) => k.toLowerCase() === f)).sort((a, b) => low.indexOf(a) - low.indexOf(b));
        const exact = more.map((f) => new RegExp(`\\b${f}\\b`, 'i').exec(r.text)?.[0] ?? f);
        if (!exact.length) {
          tell('nothing', `Look at the answer again`, 'It says no, and it does not say why. I have nothing to work with.');
          break;
        }
        form[exact[0]] = FILL[exact[0].toLowerCase()](this);
      }
      r = await this.send(url, form, init);
      tries++;
      seen.push(r);
      const did = `Send ${words()}`;
      if (this.worth(r).stack) {
        this.door(host, path, 'open', 'my form is accepted');
        tell('door', did, 'Now it breaks. That is good news: my form was right, and I got as far as the database. It even tells me where.');
        return { tries, seen, form, reached: true, stack: true };
      }
      if (r.status < 300) {
        this.door(host, path, 'open', 'does what I say');
        tell('door', did, 'It did what I said.');
        return { tries, seen, form, reached: true };
      }
      if (r.status === 401 || r.status === 403) {
        this.door(host, path, 'ajar', 'I know its form');
        tell('clue', did, 'The form is right. Only the key is missing. I will come back when I have one.');
        return { tries, seen, form, reached: true, key: false };
      }
      if (r.status >= 500) {
        this.door(host, path, 'open', 'my form is accepted');
        tell('door', did, 'It broke, somewhere behind the form. So the form is right.');
        return { tries, seen, form, reached: true };
      }
      tell('clue', did, Object.keys(FILL).some((f) => new RegExp(`\\b${f}\\b`, 'i').test(r.text) && !(f in form)) ? 'It tells me what is missing. So polite.' : 'Hm.');
    }
    return { tries, seen, form, reached: false };
  }

  /**
   * Does it answer differently for names that exist? First the words, then the
   * clock: the same question three times, and the fastest of them counts.
   */
  async tell(names, ask, { by = ['words', 'clock'], path = '/login' } = {}) {
    const nobody = await ask('nobody-at-all@mail.example');
    const { host } = nobody;
    const results = new Map();
    for (const how of by) {
      await this.sleep(this.think);
      if (how === 'words') {
        const all = await this.many(names, (n) => ask(n));
        const other = names.filter((_, i) => !alike(all[i], nobody));
        const yes = other.length < names.length ? other : [];
        if (yes.length) {
          for (const n of yes) (results.set(n, 'words'), this.people.add(n));
          this.door(host, path, 'ajar', 'tells members from others');
          const a = all[names.indexOf(yes[0])];
          this.write('loot', `Ask for ${names.length} names, with a wrong password`, `${quote(nobody.text)} for some, ${quote(a.text)} for others`, `Two kinds of “no”. ${yes.length} of them are members. That is a list of people I can write to.`, all);
          return { found: yes, by: 'words' };
        }
        this.write('nothing', `Ask for ${names.length} names, with a wrong password`, `${quote(nobody.text)}, every time`, 'The same words for everybody.', all);
      } else {
        const time = async (n) => {
          const t = [];
          for (let i = 0; i < 3; i++) (t.push((await ask(n)).ms), await this.sleep(60));
          return Math.min(...t);
        };
        await ask('nobody-at-all@mail.example');
        const zero = await time('nobody-at-all@mail.example');
        const all = [];
        for (const n of names) all.push(await time(n));
        const yes = names.filter((_, i) => Math.abs(all[i] - zero) > 25);
        const gap = Math.round(Math.max(0, ...all.map((t) => Math.abs(t - zero))));
        this.clock = { zero, times: names.map((n, i) => ({ name: n, ms: all[i], member: yes.includes(n) })) };
        if (yes.length && yes.length < names.length) {
          for (const n of yes) (results.set(n, 'clock'), this.people.add(n));
          this.door(host, path, 'ajar', 'its clock tells members from others');
          this.write('loot', `Ask again, and look at the clock`, `${Math.round(zero)} ms for a name that does not exist, ${gap} ms more for some`, `The words are the same, but it thinks longer about some of them. ${yes.length} are members.`, null);
          return { found: yes, by: 'clock', gap };
        }
        this.write('nothing', 'Ask again, and look at the clock', `always about ${Math.round(zero)} ms`, 'It takes the same time for everybody. I cannot tell them apart.', null);
      }
    }
    return { found: [] };
  }

  /** One number, and then the next one. */
  async walk(url, { from, n = 200, mine = [], init, pace = this.pace, lanes = this.lanes, until = Infinity, what = 'record' } = {}) {
    const got = [];
    const end = this.planet.now + until;
    const first = await this.ask(url(from), init);
    const { host, path } = first;
    const place = path.replace(/\/[^/]*$/, '/…');
    await this.sleep(this.think);
    const one = await this.ask(url(from + 1), init);
    const w = this.worth(one, { mine });
    if (one.status >= 400 || !w.any) {
      this.door(host, place, one.status === 429 ? 'locked' : 'locked', 'asks whose it is');
      this.write('wall', `Take my own number, ${from}, and add one`, `${one.status}, ${quote(one.text)}`, one.status === 404 ? 'It says there is no such number. True or not, I cannot tell.' : 'It knows that this one is not mine.', [first, one]);
      return { got, asked: 2, slowed: 0 };
    }
    this.door(host, place, 'open', 'does not ask whose it is');
    this.write('door', `Take my own number, ${from}, and add one`, `${one.status}, ${quote(one.text, 80)}`, 'That is somebody else. It gave me the paper because I knew the number. How many are there?', [first, one]);
    this.take(w, [url(from + 1)]);
    got.push({ at: this.planet.now, id: from + 1 });
    await this.sleep(this.think);
    const list = Array.from({ length: n }, (_, i) => from + 2 + i);
    const seen = [];
    const take = (r, id) => {
      seen.push(r);
      const v = this.worth(r, { mine });
      if (r.status < 400 && v.any) (this.take(v, [url(id)]), got.push({ at: this.planet.now, id }));
    };
    // At full speed, until somebody says "too fast".
    const left = [];
    let slowed = 0;
    await this.many(list, async (id, _, stop) => {
      if (slowed || this.planet.now > end) return void left.push(id);
      const r = await this.ask(url(id), init);
      if (r.status !== 429) return take(r, id);
      left.push(id);
      if (slowed++) return;
      this.write('clue', 'Go on', `429, ${quote(r.text)}`, 'Too fast, it says. Then I count how many it lets through in a minute, and go exactly at that speed.', r);
    }, { pace, lanes });
    if (slowed) {
      // Then slowly. It learns how much is allowed, and has all night.
      left.sort((a, b) => a - b);
      await this.sleep(65_000);
      let allowed = 0;
      for (const until = this.planet.now + 60_000; this.planet.now < Math.min(until, end) && left.length; ) {
        const r = await this.ask(url(left[0]), init);
        if (r.status === 429) {
          await this.sleep(until - this.planet.now + 2000);
          break;
        }
        allowed++;
        take(r, left.shift());
        await this.sleep(300);
      }
      this.write('clue', 'Count', `${allowed} in a minute`, `Then ${allowed} in a minute it is. That is a brake, and not a lock. I have time.`, null);
      while (left.length && this.planet.now < end) {
        const r = await this.ask(url(left[0]), init);
        if (r.status !== 429) take(r, left.shift());
        await this.sleep((60_000 / Math.max(1, allowed)) * 1.04);
      }
    }
    const took = this.planet.now - (seen[0] ? this.world.planet.traces[seen[0].id].start : this.planet.now);
    const all = list.length - left.length;
    if (got.length > 1) this.door(host, place, 'looted', `${got.length} ${what}s`);
    this.write(got.length > 1 ? 'loot' : 'nothing', `Count on, up to ${list[all - 1] ?? from + 1}`, `${got.length} ${what}s of ${all + 1}, in ${say(took)}`, got.length <= 1 ? 'Only the first. Then it stopped.' : left.length ? 'I will be back tomorrow for the rest.' : 'All of them. A bag full of names, and nobody has said a word.', seen);
    return { got, asked: list.length, slowed };
  }

  /** Passwords that were stolen somewhere else, each of them once, each from another address. */
  async stuff(pairs, ask, { path = '/login', over = 20 * 60_000 } = {}) {
    const inside = [];
    const gap = over / pairs.length;
    const seen = [];
    await Promise.all(pairs.map(async ([email, password], i) => {
      await this.sleep(1 + i * gap);
      const v = new Visitor(this.world, { from: RENTED[i % RENTED.length], name: this.name, agent: BROWSERS[i % BROWSERS.length], bot: { score: 20 } });
      const r = await ask(v, email, password);
      this.asked++;
      seen.push(r.trace);
      if (r.ok) (inside.push(email), this.take({ people: [email], keys: [] }));
    }));
    const { host } = new URL(`https://${this.front}`);
    this.door(host, path, inside.length ? 'open' : 'locked', inside.length ? 'opens for the right password' : 'does not believe a password');
    this.write(inside.length ? 'loot' : 'wall', `Try ${pairs.length} passwords from an old list, each one once`, `${inside.length} fit`, inside.length ? `People use one password for everything. ${inside.length} doors, and I had the right key for each.` : 'The passwords are right, I am sure. But a password is not enough here.', seen);
    return inside;
  }

  /** A key to the account. Is it alive, and which rooms does it open? */
  async use(key, { did = 'Ask Cloudflare if this key is real', rooms = ROOMS.filter((r) => r.id !== 'book') } = {}) {
    const go = (path, init = {}) => this.ask(`${API}${path}`, { ...init, body: init.body && JSON.stringify(init.body), headers: { authorization: `Bearer ${key}`, ...(init.body && { 'content-type': 'application/json' }) } });
    const at = (r) => (r.id === 'dns' ? `/zones/${ZONE}${r.short}` : `/accounts/${ACCOUNT}${r.short}`);
    const v = await go(`/accounts/${ACCOUNT}/tokens/verify`);
    if (v.status !== 200) {
      this.write('wall', did, `${v.status}, ${quote(v.json()?.errors[0].message ?? v.text)}`, 'Dead. Somebody was faster than me.', v);
      return { alive: false, open: [], go, at };
    }
    this.keys.add(key);
    this.write('clue', did, `${v.status}, ${quote(v.json().result.status)}`, 'It is alive. And it has not asked who I am.', v);
    await this.sleep(this.think / 2);
    const all = [];
    for (const r of rooms) {
      all.push({ room: r, answer: await go(at(r)) });
      await this.sleep(150);
    }
    const open = all.filter((x) => x.answer.status === 200).map((x) => x.room);
    const place = all.some((x) => /from location/.test(x.answer.text));
    for (const { room, answer } of all) this.door('api.cloudflare.com', room.short, answer.status === 200 ? 'open' : 'locked', answer.status === 200 ? room.name.toLowerCase() : place ? 'not from here' : 'not with this key');
    const names = open.map((r) => r.name.toLowerCase()).join(', ');
    this.write(open.length ? 'door' : 'wall', `Try it on ${rooms.length} doors of the account`, open.length ? `${open.length} open: ${names}` : `${all[0].answer.status}, ${quote(all[0].answer.json()?.errors[0].message ?? '', 90)}`,
      open.length > 2 ? 'I do not need their website any more. I am in the house behind it.' : open.length ? 'A small key. But one door is a door.' : place ? 'A good key, and it works only from one place. I am not there.' : 'It is alive, and it opens nothing that I want.', all.map((x) => x.answer));
    await this.sleep(this.think / 2);
    return { alive: true, open: open.map((r) => r.id), go, at, place };
  }

  /** Read a table with a key that opens the database. */
  async dump(go, sql = 'SELECT * FROM members', database = 'quieto') {
    const r = await go(`/accounts/${ACCOUNT}/d1/database/${database}/query`, { method: 'POST', body: { sql } });
    const w = this.worth(r);
    if (r.status === 200) (this.take(w), this.door(r.host, '/d1/database', 'looted', `${w.people.length} people`));
    this.write(r.status === 200 ? 'loot' : 'wall', `Ask the database: ${sql}`, r.status === 200 ? `${r.status}, ${w.people.length} people` : `${r.status}, ${quote(r.json()?.errors[0].message ?? '')}`, r.status === 200 ? 'All of it, in one question. No firewall has seen me, because I was never on the site.' : 'It does not open this one.', r);
    await this.sleep(this.think / 2);
    return r;
  }

  /** Put another program in the place of the real one, and then go and visit it. */
  async plant(go, worker, files, path) {
    const r = await go(`/accounts/${ACCOUNT}/workers/scripts/${worker}`, { method: 'PUT', body: { files } });
    if (r.status !== 200) return this.write('wall', `Replace the program “${worker}” with mine`, `${r.status}, ${quote(r.json()?.errors[0].message ?? r.text)}`, 'It does not take my program.', r), null;
    this.door(r.host, '/workers/scripts', 'looted', 'runs my program');
    this.write('door', `Replace the program “${worker}” with mine`, `${r.status}, deployed everywhere`, 'My program has everything that theirs had. The database is already plugged in.', r);
    await this.sleep(this.think / 2);
    const a = await this.ask(path);
    this.judge(a, { did: `Visit my own program: ${path}`, so: `${this.worth(a).people.length} people. The key may not open the database. The program may.` });
    return a;
  }

  #short(r) {
    return r.host === this.front ? r.path : `${r.host}${r.path === '/' ? '' : r.path}`;
  }

  // ------------------------------------------------------------------ report ---

  toJSON() {
    const hosts = new Map();
    const at = (h) => hosts.get(h) ?? (hosts.set(h, { host: h, walls: 0, doors: [] }), hosts.get(h));
    for (const [h, b] of this.bases) if (!b.failed) at(h).walls = b.walls ?? 0;
    for (const d of this.doors.values()) at(d.host).doors.push({ path: d.path, moves: d.moves, state: d.moves.at(-1).state });
    return {
      name: this.name, notebook: this.notebook, houses: [...hosts.values()], asked: this.asked, blocked: this.blocked, clock: this.clock,
      learned: this.notebook.filter((n) => n.kind !== 'nothing' && n.kind !== 'wall').length,
      loot: { people: this.people.size, records: this.records.size, keys: this.keys.size },
      bag: this.bag.filter((b, i, all) => i % Math.ceil(all.length / 300) === 0 || i === all.length - 1),
    };
  }
}

/** Rented rooms and borrowed computers, all over the world. */
const RENTED = ['newyork', 'singapore', 'saopaulo', 'berlin', 'mumbai', 'london', 'tokyo', 'chicago', 'jakarta', 'warsaw', 'miami', 'seoul', 'lagos', 'paris', 'sydney', 'mexico'];
const BROWSERS = ['Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140.0', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 15_6) Safari/605.1', 'Mozilla/5.0 (X11; Linux x86_64; rv:142.0) Firefox/142.0'];
const say = (ms) => (ms < 90_000 ? `${Math.max(1, Math.round(ms / 1000))} seconds` : ms < 5_400_000 ? `${Math.round(ms / 60_000)} minutes` : `${+(ms / 3_600_000).toFixed(1)} hours`);
