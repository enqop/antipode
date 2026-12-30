// One run: take a scene (some code, some settings, some people), let the planet
// turn until nothing is left to happen, and write down everything.

import { Planet } from './planet.js';
import { Runtime } from './runtime.js';
import { Edge } from './edge/edge.js';
import { Server } from './edge/origin.js';
import { RuleError } from './edge/rules.js';
import { Visitor, Dns } from './visitors.js';
import { Trace } from './trace.js';
import { CodeError } from './code.js';
import { jsonc, terraform, complaints, ConfigError } from './config.js';
import { bill } from './bill.js';
import { place, MOUNTAIN } from './geo.js';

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

/** Put everything in its place. Nothing moves yet. */
async function build(scene) {
  const files = scene.files ?? {};
  let zone = { name: DOMAIN, ssl: 'full', ...scene.zone };
  const tf = scene.terraform ?? files['zone.tf'];
  if (tf) {
    const t = terraform(tf);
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
    const config = typeof w.config === 'object' ? w.config : jsonc(w.config ?? w.files['wrangler.jsonc']);
    const wrong = complaints(config, w.files);
    if (wrong.length) throw new ConfigError(wrong[0], 'wrangler.jsonc', 1);
    runtime.deploy(config.name, { files: w.files, config, assets: w.assets ?? scene.assets, secrets: w.secrets ?? scene.secrets });
    await runtime.check(config.name);
    first ??= config.name;
    for (const r of [config.routes ?? [], config.route ?? []].flat()) {
      const pattern = typeof r === 'string' ? r : r.pattern;
      (zone.routes ??= []).push({ pattern: r.custom_domain ? `${pattern}/*` : pattern, worker: config.name });
    }
  }
  if (first && !zone.routes?.length) zone.routes = [{ pattern: `${zone.name}/*`, worker: first }];
  for (const r of zone.routes ?? []) {
    const host = r.pattern.split('/')[0];
    if (!host.includes('*') && !zone.records.some((x) => x.name === '@' && host === zone.name || host === x.name || host === `${x.name}.${zone.name}`)) {
      zone.records.push({ type: 'AAAA', name: host === zone.name ? '@' : host, content: '100::', proxied: true, ttl: 1 });
    }
  }
  for (const host of Object.keys(zone.buckets ?? {})) zone.records.push({ type: 'CNAME', name: host, content: 'public.r2.dev', proxied: true, ttl: 1 });

  const edge = new Edge(planet, runtime, servers, zone);
  const world = { planet, runtime, servers, zone, edge, notes: [], scene };
  world.dns = new Dns(planet, edge, zone);
  return Object.assign(world, hands(world));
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

  // Cron triggers fire on their own.
  const end = scene.for ?? Infinity;
  if (end < Infinity) {
    for (const w of runtime.workers.values()) {
      for (const cron of w.traffic[0].version.config.triggers?.crons ?? []) {
        for (const at of times(cron, planet.start, end)) start(at, () => hands(world).cron(w.name, cron), 'cron');
      }
    }
  }
  await planet.clock.run(end);
  if (world.broken) throw world.broken;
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
    end: Math.max(scene.show ?? 0, ...visits.map((v) => v.end ?? 0), ...jobs.map((j) => j.end ?? 0), scene.for ?? 0),
    visits,
    jobs,
    events: planet.events,
    usage,
    bill: bill(usage, { times, plan: planet.plan, stored: scene.stored }),
    servers: servers.map((s) => ({ name: s.name, ip: s.ip, at: s.at.id, hands: s.hands, requests: s.requests, sent: s.sent, most: s.most, samples: s.samples })),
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
    points: planet.points,
    blocked: edge.blocked,
    dns: world.dns.asked,
    notes: world.notes,
    home: MOUNTAIN.id,
    extra: scene.collect?.(world),
  };
}
