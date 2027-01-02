// One run: take a scene (some code, some settings, some people), let the planet
// turn until nothing is left to happen, and write down everything.

import { Planet } from './planet.js';
import { Runtime } from './runtime.js';
import { Edge } from './edge/edge.js';
import { Server } from './edge/origin.js';
import { RuleError } from './edge/rules.js';
import { Visitor, Dns } from './visitors.js';
import { Stranger } from './stranger.js';
import { Trace } from './trace.js';
import { CodeError } from './code.js';
import { jsonc, terraform, zoneOf, about, complaints, ConfigError } from './config.js';
import * as tf from './plan.js';
import { bill } from './bill.js';
import { place, MOUNTAIN } from './geo.js';
import { arrive, lookup } from './mail.js';
import { Account } from './account.js';
import { build as buildAll } from './ci.js';

const DOMAIN = 'quieto.example';

export async function run(scene) {
  let planet;
  try {
    const world = await build(scene);
    planet = world.planet;
    await play(world, scene);
    return report(world, scene);
  } catch (e) {
    if (e instanceof CodeError || e instanceof ConfigError || e instanceof RuleError) {
      return { ok: false, mistake: { message: e.message, file: e.file ?? 'zone.tf', line: e.line } };
    }
    if (planet && /never ends/.test(e.message)) return { ok: false, mistake: { message: e.message } };
    throw e;
  }
}

const asBlock = ([address, attributes]) => ({ labels: address.split('.'), line: 1, ...attributes });

/** Put everything in its place. Nothing moves yet. */
async function build(scene) {
  const files = scene.files ?? {};
  let zone = { name: DOMAIN, ssl: 'full', ...scene.zone };
  const tfFile = files['zone.tf'] == null ? Object.keys(files).find((f) => f.endsWith('.tf')) ?? 'zone.tf' : 'zone.tf';
  const text = scene.terraform ?? files[tfFile];
  if (text) {
    const t = terraform(text, tfFile, scene.variables);
    zone = {
      ...zone, ...t,
      records: t.records.length ? t.records : zone.records,
      rulesets: [...(zone.rulesets ?? []), ...t.rulesets],
      access: [...(zone.access ?? []), ...t.access],
    };
    if (t.ingress && zone.tunnel) zone.tunnel = { ...zone.tunnel, ingress: t.ingress };
  }

  const planet = await Planet.create({ seed: scene.seed, start: scene.start, plan: scene.plan, colos: scene.colos, zone });
  if (scene.home) planet.home = place(scene.home);
  if (scene.broken) planet.broken = scene.broken;
  if (scene.slowMail) planet.slowMail = scene.slowMail;
  const runtime = new Runtime(planet, scene.resources);
  const servers = [scene.server === null ? [] : (scene.server ?? {})].flat().map((s) => new Server(planet, s));
  zone.records ??= [{ type: 'A', name: '@', content: servers[0]?.ip ?? '192.0.2.1', proxied: true, ttl: 1 }];

  const workers = [];
  if (files['wrangler.jsonc']) workers.push({ files });
  workers.push(...(scene.workers ?? []));
  let first = null;
  for (const w of workers) {
    const source = w.config ?? w.files['wrangler.jsonc'];
    const config = typeof source === 'object' ? source : jsonc(source);
    const wrong = complaints(config, w.files, scene.folder);
    if (wrong.length) throw new ConfigError(wrong[0], 'wrangler.jsonc', typeof source === 'object' ? 1 : about(source, wrong[0]));
    runtime.deploy(config.name, { files: w.files, config, assets: w.assets ?? scene.assets, secrets: w.secrets ?? scene.secrets });
    await runtime.check(config.name);
    first ??= config.name;
    for (const r of [config.routes ?? [], config.route ?? []].flat()) {
      const pattern = typeof r === 'string' ? r : r.pattern;
      (zone.routes ??= []).push({ pattern: r.custom_domain ? `${pattern}/*` : pattern, worker: config.name, own: Boolean(r.custom_domain) });
    }
  }
  await sideDoors(scene, zone, runtime, workers);
  if (first && !zone.routes?.length) zone.routes = [{ pattern: `${zone.name}/*`, worker: first }];
  for (const r of zone.routes ?? []) {
    const host = r.pattern.split('/')[0];
    if (!host.includes('*') && !zone.records.some((x) => x.name === '@' && host === zone.name || host === x.name || host === `${x.name}.${zone.name}`)) {
      zone.records.push({ type: 'AAAA', name: host === zone.name ? '@' : host, content: '100::', proxied: true, ttl: 1 });
    }
  }
  for (const host of Object.keys(zone.buckets ?? {})) zone.records.push({ type: 'CNAME', name: host, content: 'public.r2.dev', proxied: true, ttl: 1 });

  others(scene, zone, planet, servers);
  const edge = new Edge(planet, runtime, servers, zone);
  const world = { planet, runtime, servers, zone, edge, notes: [], scene, plans: [] };
  if (text) {
    world.made = tf.resources(text).all; // what Terraform remembers, by its name in the file
    const own = zoneOf([...world.made].map(asBlock)).records.length;
    world.others = own ? zone.records.slice(own) : []; // records that somebody else has made
  }
  world.dns = new Dns(planet, edge, zone);
  // Not Object.assign, which would copy the time as it is now instead of the clock.
  Object.defineProperties(world, Object.getOwnPropertyDescriptors(hands(world)));
  // The keys to the account itself, if the settings have any.
  if (zone.tokens || scene.account) {
    world.account = new Account(world, scene.account);
    servers.find((s) => s.name === 'api.cloudflare.com').handle = (...a) => world.account.handle(...a);
  }
  return world;
}

/**
 * The addresses under workers.dev. A Worker has one of its own if there is no
 * other route, or if somebody wants it. And there is one for every preview.
 */
async function sideDoors(scene, zone, runtime, workers) {
  const mine = scene.subdomain ?? 'quieto';
  zone.platform = new Map();
  for (const [i, w] of workers.entries()) {
    const config = typeof w.config === 'object' ? w.config : jsonc(w.config ?? w.files['wrangler.jsonc']);
    const on = config.workers_dev ?? !(config.route || config.routes?.length);
    if (on) zone.platform.set(`${config.name}.${mine}`, { worker: config.name });
    if (!(config.preview_urls ?? on)) continue;
    for (const p of scene.previews ?? []) {
      if ((p.worker ?? (i === 0 ? config.name : null)) !== config.name) continue;
      const files = { ...w.files, ...p.files };
      const c = p.files?.['wrangler.jsonc'] ? jsonc(p.files['wrangler.jsonc']) : config;
      const name = `${config.name} ${p.name}`;
      runtime.deploy(name, { files, config: preview(c, name), assets: w.assets ?? scene.assets, secrets: c.previews ? p.secrets : (w.secrets ?? scene.secrets), tag: p.name });
      await runtime.check(name);
      zone.platform.set(`${p.name}-${config.name}.${mine}`, { worker: name, of: config.name, preview: true });
    }
  }
}

/**
 * With a "previews" block, a preview gets what is written there and nothing else.
 * Without it, this is a version with an address: other code, and the real data.
 */
function preview(c, name) {
  const shared = { ...c, name, routes: undefined, route: undefined, triggers: undefined, queues: c.queues && { producers: c.queues.producers } };
  if (!c.previews) return { ...shared, durable_objects: c.durable_objects && { bindings: c.durable_objects.bindings.map((b) => ({ script_name: c.name, ...b })) } };
  const { name: _, main, compatibility_date, compatibility_flags, assets, exports, migrations, placement, observability, limits } = shared;
  const p = c.previews;
  return { name, main, compatibility_date, compatibility_flags, assets, exports, migrations, placement, observability, limits, ...p, kv_namespaces: p.kv_namespaces?.map((b) => ({ ...b, store: `for previews ${b.id ?? b.binding}` })) };
}

/** Computers and domains that belong to somebody else. Visitors can go there, and Workers can call them. */
function others(scene, zone, planet, servers) {
  zone.elsewhere = {};
  const all = { ...(zone.tokens || scene.account ? { 'api.cloudflare.com': { ip: '104.16.132.10', ms: 60, at: 'chicago' } } : {}), ...scene.elsewhere };
  for (const [i, [host, e]] of Object.entries(all).entries()) {
    const ip = e.ip ?? `198.51.100.${100 + i}`;
    zone.elsewhere[host] = { ms: 30, at: 'berlin', ...e, ip };
    if (!e.origin) servers.push(new Server(planet, { ms: 30, at: 'berlin', ...e, ip, name: host, hands: 500, uplink: 10_000, foreign: true }));
  }
}

/** What the people who run the site can do while the clock is ticking. */
function hands(world) {
  const { planet, runtime, edge, zone } = world;
  return {
    get now() {
      return planet.now;
    },
    sleep: (ms) => planet.sleep(ms),
    say: (text) => planet.event('note', { text }),
    deploy(files, options = {}) {
      const all = { ...(world.scene.files ?? {}), ...files };
      const config = jsonc(all['wrangler.jsonc']);
      return runtime.deploy(config.name, { files: all, config, assets: options.assets ?? world.scene.assets, secrets: world.scene.secrets, ...options });
    },
    rollback: (name, n) => runtime.rollback(name, n),
    purge: (o) => edge.purge(o),
    server: world.servers?.[0],
    /** `terraform plan`: what would change. */
    plan(text) {
      const p = tf.plan(world.made, text);
      world.plans.push({ at: planet.now, lines: tf.lines(p), ...p });
      return p;
    },
    /** `terraform apply`. What does not depend on each other is done at the same time. */
    async apply(text) {
      const p = this.plan(text);
      const { made } = world;
      const failed = [];
      const real = (say) => {
        const z = zoneOf([...made].map(asBlock));
        Object.assign(zone, z, { records: [...z.records, ...world.others] });
        if (say) planet.event('terraform', { text: say });
      };
      for (const a of p.actions) if (a.do === 'move') (made.set(a.address, made.get(a.from)), made.delete(a.from));
      await Promise.all(p.actions.map(async (a) => {
        const type = a.address.split('.')[0];
        if (a.do === 'create' || a.do === 'change') {
          await planet.sleep(350);
          // Cloudflare does not take the same record twice.
          const same = a.do === 'create' && type === 'cloudflare_dns_record' && [...made].find(([k, r]) => k.startsWith(type) && r.name === a.after.name && r.type === a.after.type && r.content === a.after.content);
          if (same) return void failed.push(`Error: failed to make http request: An identical record already exists. (${a.address})`);
          made.set(a.address, a.after);
          real(`Terraform ${a.do === 'create' ? 'creates' : 'changes'} ${a.address.split('.')[1]}`);
        } else if (a.do !== 'move') {
          await planet.sleep(400);
          made.delete(a.address);
          real(`Terraform destroys ${a.address.split('.')[1]}`);
          if (a.do === 'replace') {
            await planet.sleep(350);
            made.set(a.address, a.after);
            real(`Terraform creates ${a.address.split('.')[1]} again`);
          }
        }
      }));
      world.plans.at(-1).applied = failed.length ? failed : true;
      return failed;
    },
    /** Somebody changes something in the dashboard. Terraform finds out the next time it looks. */
    click(address, change) {
      const had = world.made.get(address);
      world.made.set(address, { ...had, ...change });
      const z = zoneOf([...world.made].map(asBlock));
      Object.assign(zone, z, { records: [...z.records, ...world.others] });
      planet.event('dns.change', { name: address, ...change, text: `Somebody changes ${address.split('.')[1]} in the dashboard` });
    },
    record(name, change) {
      const r = zone.records.find((x) => x.name === name);
      Object.assign(r, change);
      planet.event('dns.change', { name, ...change });
    },
    tunnel(connected) {
      zone.tunnel.connected = connected;
      planet.event('note', { text: connected ? 'The tunnel is there again' : 'The tunnel is gone' });
    },
    crash: (name) => {
      for (const w of runtime.workflows.values()) if (!name || w.name === name) w.crash();
      planet.event('note', { text: 'A machine dies' });
    },
    /**
     * What the public lists of certificates say about this domain. The free certificate
     * covers the domain and one level below it with a star. A custom domain of a Worker
     * gets a certificate for exactly this name.
     */
    certificates: () => [zone.name, `*.${zone.name}`, ...(zone.routes ?? []).filter((r) => r.own).map((r) => r.pattern.split('/')[0])],
    /** The computer that builds and publishes begins its work. */
    build: (options) => buildAll(world, options),
    /** A letter arrives. Other people's DNS is in scene.txt. */
    letter(l) {
      const r = { at: planet.now, ...arrive(l, lookup(zone, world.scene.txt)) };
      (world.letters ??= []).push(r);
      return r;
    },
    query: (db, sql, params) => runtime.d1Of(db).primary.db.run(sql, params).rows,
    kv: (name) => runtime.kvOf(name),
    async cron(name, cron) {
      const trace = new Trace(planet, 'cron', { at: planet.home.id, label: `cron ${cron}` });
      await runtime.scheduled(runtime.workers.get(name), cron, trace, planet.nearest(planet.home));
    },
  };
}

async function play(world, scene) {
  const { planet, runtime } = world;
  const start = (at, fn, who) => planet.clock.at(at, async () => {
    try {
      await fn();
    } catch (e) {
      if (e instanceof CodeError || e instanceof ConfigError || e instanceof RuleError) world.broken = e;
      else world.notes.push({ at: planet.now, who, message: String(e?.message ?? e), stack: String(e?.stack ?? '').split('\n').slice(0, 4).join('\n') });
    }
  }, { who });

  const people = typeof scene.people === 'function' ? scene.people(planet.dice, world) : (scene.people ?? []);
  for (const p of people) {
    const visitor = new Visitor(world, p);
    start(p.at ?? 0, () => (p.do ? p.do(visitor, world) : visitor.fetch(p.path ?? '/', p)), p.name ?? visitor.city.name);
  }
  for (const d of scene.during ?? []) start(d.at ?? 0, () => d.do(world), 'operator');
  for (const l of scene.letters ?? []) start(l.at ?? 0, () => world.letter(l), 'post');
  if (scene.stranger) {
    const { at = 0, plan, ...options } = scene.stranger;
    const stranger = (world.stranger = new Stranger(world, options));
    start(at, () => plan(stranger, world), 'stranger');
  }

  // Cron triggers fire on their own.
  const end = scene.for ?? Infinity;
  if (end < Infinity) {
    for (const w of runtime.workers.values()) {
      for (const cron of w.traffic[0].version.config.triggers?.crons ?? []) {
        for (const at of times(cron, planet.start, end)) start(at, () => hands(world).cron(w.name, cron), 'cron');
      }
    }
  }
  if (world.zone.balancer?.monitor) start(0, () => world.edge.watch(end < Infinity ? end : Math.max(0, ...people.map((p) => p.at ?? 0)) + 60_000), 'monitor');
  await planet.clock.run(end);
  if (world.broken) throw world.broken;
  // Nothing is left to do, and somebody is still waiting: their answer will never come.
  if (end === Infinity) for (const t of planet.traces) if (t.kind === 'visit' && t.end == null) hung(planet, t);
}
function hung(planet, t) {
  const message = 'The Worker’s code had hung and would never generate a response. It waits for something that nobody will ever finish.';
  Object.assign(t, { end: planet.now, ms: planet.now - t.start, status: 500, by: 'worker', body: 'error code: 1101', headers: {}, error: { code: 1101, message } });
  t.log('error', message);
}

/** The minutes at which a cron expression fires, as milliseconds from the start. In UTC. */
export function times(cron, start, length) {
  const [min, hour, day, month, week] = cron.trim().split(/\s+/);
  const fits = (field, n, lo, hi) => (field ?? '*').split(',').some((part) => {
    const [range, step = 1] = part.split('/');
    const [a, b] = range === '*' ? [lo, hi] : range.includes('-') ? range.split('-').map(Number) : [Number(range), part.includes('/') ? hi : Number(range)];
    return n >= a && n <= b && (n - a) % step === 0;
  });
  const out = [];
  for (let t = Math.ceil(start / 60_000) * 60_000; t < start + length && out.length < 5000; t += 60_000) {
    const d = new Date(t);
    if (fits(min, d.getUTCMinutes(), 0, 59) && fits(hour, d.getUTCHours(), 0, 23) && fits(day, d.getUTCDate(), 1, 31) && fits(month, d.getUTCMonth() + 1, 1, 12) && fits(week, d.getUTCDay() + 1, 1, 7)) out.push(t - start);
  }
  return out;
}

/** Everything that can be drawn, counted or argued about, as plain data. */
function report(world, scene) {
  const { planet, runtime, servers, edge } = world;
  const { usage } = planet;
  const visits = [];
  const jobs = [];
  for (const t of planet.traces) (t.kind === 'visit' ? visits : jobs).push(t.toJSON());
  usage['cache.hits'] = visits.filter((v) => v.by === 'cache').length;
  const times = scene.month ? (typeof scene.month === 'number' ? scene.month : scene.month.visits / Math.max(1, visits.length)) : 1;
  const objects = [...runtime.objects.values()].flatMap((s) => [...s.objects.values()].map((o) => ({ kind: 'object', name: `${s.className} ${o.id.name ?? o.id.key.slice(0, 6)}`, at: o.at.id })));
  return {
    ok: true,
    start: planet.start,
    end: Math.max(scene.show ?? 0, ...(world.letters ?? []).map((l) => l.at + 400), ...visits.map((v) => v.end ?? 0), ...jobs.map((j) => j.end ?? 0), ...(world.builds ?? []).map((b) => (b.end ?? 0) + 500), scene.for ?? 0),
    visits,
    jobs,
    events: planet.events,
    usage,
    bill: bill(scene.month?.adjust?.(usage) ?? usage, { times, plan: planet.plan, stored: scene.stored }),
    servers: servers.filter((s) => !s.foreign).map((s) => ({ name: s.name, ip: s.ip, at: s.at.id, hands: s.hands, requests: s.requests, sent: s.sent, most: s.most, samples: s.samples })),
    things: [
      ...objects,
      ...[...runtime.d1.values()].flatMap((d) => [d.primary, ...d.replicas].map((c) => ({ kind: c.primary ? 'database' : 'replica', name: d.name, at: c.at.id }))),
      ...[...runtime.r2.values()].map((r) => ({ kind: 'bucket', name: r.name, at: r.home.id, files: r.files.size })),
      ...[...runtime.databases.entries()].map(([name, p]) => ({ kind: 'postgres', name, at: p.at.id, most: p.most, refused: p.refused })),
    ],
    isolates: [...runtime.isolates.values()].map((i) => ({ at: i.at.id, version: i.version.n, born: i.born, last: i.last })),
    queues: Object.fromEntries([...runtime.queues].map(([n, q]) => [n, { done: q.done, waiting: q.waiting.length }])),
    workflows: [...runtime.workflows.values()].flatMap((w) => [...w.instances.values()].map((i) => ({ name: w.name, id: i.id, status: i.status, starts: i.starts, output: i.output, error: i.error }))),
    gateways: Object.fromEntries([...runtime.ai.gateways].map(([n, g]) => [n, g.log])),
    outbox: planet.outbox,
    letters: world.letters ?? [],
    screens: planet.screens ?? [],
    account: world.account?.toJSON(),
    builds: (world.builds ?? []).map((b) => ({ ...b, tree: b.tree?.map(({ passenger, ...n }) => ({ ...n, passenger: Boolean(passenger) })) ?? null })),
    points: planet.points,
    plans: world.plans,
    blocked: edge.blocked,
    dns: world.dns.asked,
    notes: world.notes,
    home: MOUNTAIN.id,
    stranger: world.stranger?.toJSON(),
    extra: scene.collect?.(world),
  };
}
