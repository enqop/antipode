// What a month of this would cost.
//
// A run shows a few seconds or minutes. The bill asks: if it went on like this
// for a month, what would arrive? `times` is how often the run fits into it.

import { fact } from '../../facts/facts.js';

/** meter → [ fact with the price, units per price, words ] */
const LINES = [
  ['workers.requests', 'workers.price.requests', 1e6, 'Workers: requests'],
  ['workers.cpu', 'workers.price.cpu', 1e6, 'Workers: processor time', 'ms'],
  ['kv.reads', 'kv.price.reads', 1e6, 'KV: reads'],
  ['kv.writes', 'kv.price.writes', 1e6, 'KV: writes, deletes, lists'],
  ['r2.a', 'r2.price.a', 1e6, 'R2: writes and lists'],
  ['r2.b', 'r2.price.b', 1e6, 'R2: reads'],
  ['d1.read', 'd1.price.read', 1e6, 'D1: rows read'],
  ['d1.written', 'd1.price.written', 1e6, 'D1: rows written'],
  ['do.requests', 'do.price.requests', 1e6, 'Durable Objects: requests'],
  ['do.gbs', 'do.price.duration', 1e6, 'Durable Objects: time awake', 'GB-s'],
  ['queues.ops', 'queues.price', 1e6, 'Queues: operations'],
  ['workflows.steps', 'workflows.price.steps', 1e5, 'Workflows: steps'],
  ['ai.neurons', 'ai.price', 1e3, 'Workers AI: neurons'],
  ['logs.gb', 'logs.price', 1, 'Logs: written', 'GB'],
  ['vectorize.queried', 'vectorize.price.queried', 1e6, 'Vectorize: dimensions queried'],
];

/** Things that grow but cost nothing here. Worth seeing because elsewhere they do. */
const FREE = [
  ['assets.requests', 'Static files'],
  ['cache.hits', 'Answers from the cache'],
  ['r2.out', 'Data sent out from R2'],
];

export function bill(usage, { times = 1, plan = 'paid', stored = {} } = {}) {
  const u = { ...usage, 'do.gbs': (usage['do.seconds'] ?? 0) * 0.128 };
  const lines = [];
  for (const [meter, id, per, name, unit] of LINES) {
    const used = (u[meter] ?? 0) * times;
    if (!used) continue;
    const f = fact(id);
    const included = f.included ?? (f.free ? f.free * 30 : 0);
    const over = Math.max(0, used - included);
    lines.push({ meter, name, unit, used, included, price: f.v, per, cost: (over / per) * f.v, fact: id });
  }
  for (const [what, id, name] of [['r2', 'r2.price.storage', 'R2: storage'], ['kv', 'kv.price.storage', 'KV: storage'], ['d1', 'd1.price.storage', 'D1: storage']]) {
    if (!stored[what]) continue;
    const f = fact(id);
    lines.push({ meter: `${what}.storage`, name, unit: 'GB', used: stored[what], included: f.included, price: f.v, per: 1, cost: Math.max(0, stored[what] - f.included) * f.v, fact: id });
  }
  for (const [meter, name] of FREE) if (u[meter]) lines.push({ meter, name, used: u[meter] * times, cost: 0, free: true });
  const base = plan === 'paid' && lines.length ? fact('workers.price.base').v : 0;
  return { base, lines, total: base + lines.reduce((n, l) => n + l.cost, 0), times };
}

export const dollars = (n) => (n === 0 ? '$0' : n < 0.01 ? 'less than 1¢' : n < 100 ? `$${n.toFixed(2)}` : `$${Math.round(n).toLocaleString('en')}`);
