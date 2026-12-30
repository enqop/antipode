// Runs small programs on workerd, Cloudflare's own runtime, and in our simulator, and
// compares every answer.
//
//   npm install --prefix tools/real
//   node tools/real/compare.mjs            all of them
//   node tools/real/compare.mjs D1 -v      one group, with every answer
//
// If you have Miniflare somewhere else: MINIFLARE=/path/to/node_modules/miniflare

import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { programs } from './programs.mjs';
import { run } from '../../src/sim/run.js';
import { different } from './different.mjs';

const from = process.env.MINIFLARE ? `${process.env.MINIFLARE}/` : import.meta.url;
const { Miniflare, convertV4MiniflareOptions } = await import(pathToFileURL(createRequire(from).resolve(process.env.MINIFLARE ?? 'miniflare')).href);
const args = process.argv.slice(2);
const wanted = args.filter((a) => a !== '-v');
const all = args.includes('-v');
const HEADERS = ['content-type', 'location', 'x-tea'];
const DATE = '2026-12-01';

const picture = async (r) => ({ status: r.status, headers: Object.fromEntries(HEADERS.map((k) => [k, r.headers.get(k)]).filter(([, v]) => v)), body: typeof r.text === 'string' ? r.text : await r.text() });

async function real(p) {
  const mf = new Miniflare(convertV4MiniflareOptions({
    modules: true, script: p.code, compatibilityDate: DATE, kvNamespaces: p.kv, d1Databases: p.d1, r2Buckets: p.r2,
    durableObjects: p.objects && Object.fromEntries(Object.entries(p.objects).map(([k, className]) => [k, { className, useSQLite: true }])),
    queueProducers: p.queue && { [p.queue.binding]: p.queue.name }, queueConsumers: p.queue && { [p.queue.name]: { maxBatchTimeout: 1 } },
  }));
  try {
    const out = {};
    for (const a of p.asks) out[a] = await picture(await mf.dispatchFetch(`https://quieto.example/${a}`, { redirect: 'manual' }));
    return out;
  } finally {
    await mf.dispose();
  }
}

async function ours(p) {
  const config = {
    name: 'compare', main: 'src/index.js', compatibility_date: DATE,
    kv_namespaces: p.kv?.map((binding) => ({ binding, id: binding.toLowerCase() })),
    d1_databases: p.d1?.map((binding) => ({ binding, database_name: binding.toLowerCase(), database_id: binding.toLowerCase() })),
    r2_buckets: p.r2?.map((binding) => ({ binding, bucket_name: binding.toLowerCase() })),
    durable_objects: p.objects && { bindings: Object.entries(p.objects).map(([name, class_name]) => ({ name, class_name })) },
    migrations: p.objects && [{ tag: 'v1', new_sqlite_classes: Object.values(p.objects) }],
    queues: p.queue && { producers: [{ binding: p.queue.binding, queue: p.queue.name }], consumers: [{ queue: p.queue.name, max_batch_timeout: 1 }] },
  };
  const out = {};
  const r = await run({
    files: { 'src/index.js': p.code, 'wrangler.jsonc': JSON.stringify(config) },
    people: [{ from: 'lisbon', do: async (v) => {
      for (const a of p.asks) out[a] = await picture(await v.fetch(`/${a}`, { redirect: 'manual' }));
    } }],
  });
  if (!r.ok) throw new Error(r.mistake.message);
  if (r.notes.length) throw new Error(r.notes[0].stack);
  return out;
}

let same = 0;
let known = 0;
let bad = 0;
await Promise.all(programs.filter((p) => !wanted.length || wanted.includes(p.name)).map(async (p) => {
  const [a, b] = await Promise.all([real(p), ours(p)]);
  const lines = [];
  for (const k of p.asks) {
    const [x, y] = [a[k], b[k]].map((v) => JSON.stringify(v));
    const why = different[`${p.name}: ${k}`];
    if (x === y) {
      same++;
      if (why) lines.push(`  ${k}: is the same now. Take it off the list in different.mjs.`);
      else if (all) lines.push(`  ${k}: ${x.slice(0, 200)}`);
    } else if (why) (known++, all && lines.push(`  ${k}: different, and we know it. ${why}`));
    else (bad++, lines.push(`  ${k}\n    Cloudflare: ${x?.slice(0, 500)}\n    here:       ${y?.slice(0, 500)}`));
  }
  if (lines.length) console.log(`${p.name}\n${lines.join('\n')}`);
}));
console.log(`\n${same} answers are the same. ${known} are different, and we know why. ${bad} are different.`);
process.exitCode = bad ? 1 : 0;
