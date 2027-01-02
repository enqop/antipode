// The playground: a few beginnings, and what happens when somebody presses the button.

import { night } from '../sim/night.js';
import { about, ConfigError, jsonc, shapes } from '../sim/config.js';
import { dollars } from '../sim/bill.js';

const conf = (more = '') => `{
  "name": "quieto",
  "main": "src/index.js",
  "compatibility_date": "2026-12-01"${more ? `,\n${more}` : ''}
}
`;

export const beginnings = [
  {
    id: 'empty', name: 'An empty planet', say: 'One small Worker, and nothing else.',
    files: {
      'night.txt': `# One line is one thing that happens. Change the numbers, or add a line.

there is no server

10 people from everywhere open /
at 1s, Kenji from Tokyo opens /stars
at 2s, Kenji opens /stars
`,
      'src/index.js': `export default {
  async fetch(request, env, ctx) {
    const { pathname } = new URL(request.url);
    const { city, colo } = request.cf;

    if (pathname === '/stars') {
      return Response.json({ stars: 200_000 });
    }
    return new Response(\`Good evening, \${city}! This is \${colo}.\`);
  },
};
`,
      'wrangler.jsonc': conf(),
    },
  },
  {
    id: 'photo', name: 'A famous photo', say: 'A server on a mountain, a thin cable, and Cloudflare in front.',
    files: {
      'night.txt': `the server needs 40 ms and sends 50 megabits a second

0s to 20s, 80 people from everywhere open /photo?id=carina

# The generator stops for a while. Who still sees the photo?
at 12s, the server goes dark
at 40s, the server comes back
14s to 30s, 40 people from everywhere open /photo?id=carina
`,
      'zone.tf': `# What Cloudflare does in front of your server.
resource "cloudflare_ruleset" "cache" {
  zone_id = var.zone_id
  name    = "What may be kept"
  kind    = "zone"
  phase   = "http_request_cache_settings"

  rules = [{
    description = "Photos"
    expression  = "http.request.uri.path eq \\"/photo\\""
    action      = "set_cache_settings"
    action_parameters = {
      cache    = true
      edge_ttl = { mode = "override_origin", default = 3600 }
    }
  }]
}

# Try it: with "on", far fewer questions reach the mountain.
resource "cloudflare_tiered_cache" "smart" {
  zone_id = var.zone_id
  value   = "off"
}
`,
    },
  },
  {
    id: 'seats', name: 'Ten seats', say: 'Everybody wants the same thing at the same moment.',
    files: {
      'night.txt': `there is no server

# Doors open.
0s to 2s, 40 people from everywhere post to /book
at 4s, Ana from Santiago opens /
`,
      'src/index.js': `import { DurableObject } from 'cloudflare:workers';

export default {
  async fetch(request, env) {
    // Everybody who says "tonight" speaks with the same object.
    const seats = env.SEATS.getByName('tonight');

    if (request.method === 'POST') {
      const seat = await seats.book();
      return seat
        ? Response.json({ seat })
        : Response.json({ error: 'sold out' }, { status: 409 });
    }
    return Response.json({ left: await seats.left() });
  },
};

export class Seats extends DurableObject {
  book() {
    const sold = this.ctx.storage.kv.get('sold') ?? 0;
    if (sold >= 10) return null;
    this.ctx.storage.kv.put('sold', sold + 1);
    return sold + 1;
  }

  left() {
    return 10 - (this.ctx.storage.kv.get('sold') ?? 0);
  }
}
`,
      'wrangler.jsonc': conf(`  "durable_objects": {
    "bindings": [{ "name": "SEATS", "class_name": "Seats" }]
  },
  "exports": {
    "Seats": { "type": "durable-object", "storage": "sqlite" }
  }`),
    },
  },
  {
    id: 'guestbook', name: 'A guest book', say: 'A database, and people who write into it.',
    files: {
      'night.txt': `there is no server

at 0s, Ana from Santiago posts {"name": "Ana", "says": "I saw Saturn!"} to /
at 1s, Rui from Lisbon posts {"name": "Rui", "says": "Clouds. Again."} to /
2s to 8s, 20 people from everywhere open /
`,
      'src/index.js': `export default {
  async fetch(request, env) {
    if (request.method === 'POST') {
      const { name, says } = await request.json();
      // The question marks keep a clever guest from writing SQL.
      await env.DB.prepare('INSERT INTO guests (name, says) VALUES (?, ?)')
        .bind(name, says)
        .run();
      return new Response('Thank you!', { status: 201 });
    }

    const { results } = await env.DB
      .prepare('SELECT name, says FROM guests ORDER BY id DESC LIMIT 20')
      .run();
    return Response.json(results);
  },
};
`,
      'wrangler.jsonc': conf(`  "d1_databases": [
    { "binding": "DB", "database_name": "quieto", "database_id": "5d0b8c11-7a55-4f0e-8a6b-93a3c5b1d2e4" }
  ]`),
      'schema.sql': `CREATE TABLE guests (
  id   INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  says TEXT NOT NULL
);
`,
    },
  },
  {
    id: 'mail', name: 'Letters', say: 'Answer now, work later, and survive when the other side breaks.',
    files: {
      'night.txt': `there is no server

0s to 3s, 8 people from everywhere post {"to": "guest-{n}@example.com"} to /order

at 2s, the email service breaks
at 40s, the email service comes back
`,
      'src/index.js': `export default {
  async fetch(request, env) {
    if (request.method !== 'POST') return new Response('Order here', { status: 405 });
    await env.LETTERS.send(await request.json());
    return new Response('We have your order. A letter is on its way.', { status: 202 });
  },

  async queue(batch, env) {
    for (const message of batch.messages) {
      try {
        await env.EMAIL.send({
          from: 'orders@quieto.example',
          to: message.body.to,
          subject: 'Your order',
          text: 'It is on its way!',
        });
        message.ack();
      } catch (error) {
        // Not now. Try this one again in half a minute.
        message.retry({ delaySeconds: 30 });
      }
    }
  },
};
`,
      'wrangler.jsonc': conf(`  "send_email": [{ "name": "EMAIL" }],
  "queues": {
    "producers": [{ "binding": "LETTERS", "queue": "letters" }],
    "consumers": [{ "queue": "letters", "max_batch_size": 5, "max_batch_timeout": 2, "max_retries": 5 }]
  }`),
    },
  },
  {
    id: 'door', name: 'Strangers at the door', say: 'Robots, members, and rules that should tell them apart.',
    files: {
      'night.txt': `the server needs 40 ms

# Your members.
0s to 20s, 15 people from everywhere open /login
at 3s, Ana from Santiago posts {"name": "ana", "password": "saturn"} to /login

# Everybody else.
every 1s for 15s, a robot from Warsaw opens /wp-login.php
every 100ms for 20s, a robot from Singapore posts {"name": "ana", "password": "{1-9999}"} to /login
`,
      'zone.tf': `resource "cloudflare_ruleset" "door" {
  zone_id = var.zone_id
  name    = "Who may come in"
  kind    = "zone"
  phase   = "http_request_firewall_custom"

  rules = [{
    description = "Nobody here uses WordPress"
    expression  = "http.request.uri.path contains \\"wp-\\""
    action      = "block"
  }]
}

resource "cloudflare_ruleset" "limits" {
  zone_id = var.zone_id
  name    = "How often is fair"
  kind    = "zone"
  phase   = "http_ratelimit"

  rules = [{
    description = "Password guessers"
    expression  = "http.request.uri.path eq \\"/login\\""
    action      = "block"
    ratelimit = {
      characteristics     = ["cf.colo.id", "ip.src"]
      period              = 10
      requests_per_period = 5
      mitigation_timeout  = 10
    }
  }]
}
`,
    },
  },
];

const PASS = `export default {
  async fetch(request, env, ctx) {
    // Ask the server behind you, and put a word on the answer.
    const answer = await fetch(request);
    const mine = new Response(answer.body, answer);
    mine.headers.set('x-seen-by', request.cf.colo);
    return mine;
  },
};
`;
const RULES = `# Terraform, for version 5 of the Cloudflare provider.
resource "cloudflare_ruleset" "door" {
  zone_id = var.zone_id
  name    = "Who may come in"
  kind    = "zone"
  phase   = "http_request_firewall_custom"

  rules = [{
    description = "Nobody here uses WordPress"
    expression  = "http.request.uri.path contains \\"wp-\\""
    action      = "block"
  }]
}
`;
const TABLE = `CREATE TABLE stars (
  id   INTEGER PRIMARY KEY,
  name TEXT NOT NULL
);

INSERT INTO stars (name) VALUES ('Achernar'), ('Canopus'), ('Mira');
`;
const DATABASE = '"d1_databases": [{ "binding": "DB", "database_name": "quieto", "database_id": "5d0b8c11-7a55-4f0e-8a6b-93a3c5b1d2e4" }]';

/** What can be put next to the files that are there. */
export const additions = [
  { name: 'A Worker', say: 'Code that runs in front of your server.', has: (f) => 'wrangler.jsonc' in f, add: () => ({ 'src/index.js': PASS, 'wrangler.jsonc': conf() }) },
  { name: 'Rules', say: 'Caching, the firewall, limits: written down with Terraform.', has: (f) => 'zone.tf' in f, add: () => ({ 'zone.tf': RULES }) },
  { name: 'A database', say: 'D1, with a table of stars. Your Worker finds it at env.DB.', has: (f) => 'schema.sql' in f || !('wrangler.jsonc' in f) || /d1_databases/.test(f['wrangler.jsonc']) || !/"compatibility_date": "[^"]+"/.test(f['wrangler.jsonc']),
    add: (f) => ({ 'schema.sql': TABLE, 'wrangler.jsonc': f['wrangler.jsonc'].replace(/"compatibility_date": "[^"]+"/, (m) => `${m},\n  ${DATABASE}`) }) },
];

/** How the same files go to a real account. */
export function commands(files) {
  const out = [];
  const text = files['wrangler.jsonc'];
  let c = null;
  try {
    const read = text && jsonc(text);
    if (text && !shapes(read).length) c = read;
  } catch {
    // Said below: it is the same for a comma too few and for a text in place of a list.
  }
  if (text !== undefined && !c) {
    out.push(['`wrangler.jsonc` has a mistake at the moment, so this list is not complete.', 'npx wrangler deploy --dry-run']);
  }
  if (c) {
    out.push(['Install Wrangler, Cloudflare’s command line tool, and sign in. Then try it at home first.', 'npm install --save-dev wrangler\nnpx wrangler login\nnpx wrangler dev']);
    const make = [
      ...(c.d1_databases ?? []).map((d) => `npx wrangler d1 create ${d.database_name ?? d.binding}`),
      ...(c.kv_namespaces ?? []).map((k) => `npx wrangler kv namespace create ${k.binding}`),
      ...(c.r2_buckets ?? []).map((b) => `npx wrangler r2 bucket create ${b.bucket_name}`),
      ...(c.queues?.producers ?? []).map((q) => `npx wrangler queues create ${q.queue}`),
      ...(c.vectorize ?? []).map((v) => `npx wrangler vectorize create ${v.index_name} --dimensions=768 --metric=cosine`),
    ];
    if (make.length) out.push([`Make what your Worker uses.${c.d1_databases || c.kv_namespaces ? ' The command prints an id. Put it into `wrangler.jsonc`, in place of the invented one.' : ''}`, make.join('\n')]);
    if (files['schema.sql'] && c.d1_databases?.[0]) out.push(['Build the tables: once at home, once for the world.', `npx wrangler d1 execute ${c.d1_databases[0].database_name ?? c.d1_databases[0].binding} --local --file schema.sql\nnpx wrangler d1 execute ${c.d1_databases[0].database_name ?? c.d1_databases[0].binding} --remote --file schema.sql`]);
    out.push(['Let the world see it. It gets an address at workers.dev.', 'npx wrangler deploy']);
  }
  if (files['zone.tf']) out.push(['For the rules you need a domain at Cloudflare, an API token, and one more file that names the provider and the variable `zone_id`. Look at the plan before you say yes.', 'terraform init\nterraform plan\nterraform apply']);
  if (!out.length) out.push(['Add a Worker or some rules first. A server alone needs no Cloudflare account.', 'node --version']);
  return out;
}

/** Files in, a report out. The command line has its own, src/cli/run.js, because a folder can hold more. */
export async function play({ files }, run) {
  let scene;
  try {
    scene = night(files['night.txt'] ?? '10 people from everywhere open /');
    const worker = files['wrangler.jsonc'];
    if (worker && files['schema.sql']) {
      const config = jsonc(worker);
      const [wrong] = shapes(config);
      if (wrong) throw new ConfigError(wrong, 'wrangler.jsonc', about(worker, wrong));
      const { d1_databases: list = [] } = config;
      for (const d of list) (scene.resources.d1 ??= {})[d.database_name ?? d.binding] = { schema: files['schema.sql'], location: scene.database ?? 'enam' };
    }
  } catch (e) {
    if (e instanceof ConfigError) return { ok: false, mistake: { message: e.message, file: e.file, line: e.line } };
    throw e;
  }
  const { visits, last, database, ...rest } = scene;
  // Long enough for what comes later: queues that try again, alarms, a second look.
  const report = await run({ seed: 5, ...rest, files });
  if (!report.ok) return report;
  return { ok: true, report, ...reading(report, files) };
}

const at = (list, q) => [...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * q))] ?? 0;
const ms = (n) => (n < 1000 ? `${Math.round(n)} ms` : n < 60_000 ? `${(n / 1000).toFixed(1)} s` : `${(n / 60_000).toFixed(1)} min`);

/** What is worth saying about any night. */
export function reading(r) {
  const people = r.visits.filter((v) => !v.bot);
  const fine = people.filter((v) => !v.failed && v.status < 400);
  const wrong = people.filter((v) => v.failed || v.status >= 500);
  const times = people.map((v) => v.ms);
  const cached = r.visits.filter((v) => ['cache', 'browser'].includes(v.by)).length;
  const robots = r.visits.filter((v) => v.bot);
  const read = [
    ['Good answers', `${fine.length} of ${people.length}`],
    ['Half of them waited less than', ms(at(times, 0.5))],
    ['One in a hundred waited', ms(at(times, 0.99))],
  ];
  if (cached) read.push(['From a cache', `${Math.round((cached / r.visits.length) * 100)}%`]);
  if (r.servers.length && r.servers[0].requests) read.push(['Your server heard of', `${r.servers[0].requests} of ${r.visits.length}`]);
  if (robots.length) read.push(['Robots that got through', `${robots.filter((v) => !v.failed && v.status < 400).length} of ${robots.length}`]);
  if (r.outbox.length) read.push(['Letters sent', String(r.outbox.length)]);
  read.push(['A month like this', dollars(r.bill.total)]);
  const views = ['planet', 'journey', 'answers', 'logs'];
  if (r.jobs.length) views.push('lanes');
  if (r.visits.some((v) => v.gates?.some((g) => g.rule))) views.push('gates');
  if (r.servers.some((s) => s.requests)) views.push('load');
  if ([...r.visits, ...r.jobs].some((v) => v.spans.some((s) => s.queries?.length))) views.push('rows');
  if (people.length > 20) views.push('spread');
  views.push('bill');
  const out = { read, views };
  const first = wrong[0];
  if (first) out.after = `The first thing that went wrong: ${first.who ?? 'somebody'} ${first.failed ? `got no answer, ${first.failed}` : `got status ${first.status}`}${first.error?.code && first.error.code !== first.status ? `, error ${first.error.code}` : ''}${first.error?.message && !first.failed ? `. ${first.error.message.replace(/^./, (c) => c.toUpperCase()).replace(/\.$/, '')}` : ''}.`;
  if (r.notes.length) out.after = `${out.after ?? ''}\n\nOne of the visitors stumbled: ${r.notes[0].message}`;
  return out;
}

// ----------------------------------------------------------------- the link ---

const pipe = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());

/** All files in one word, short enough for a link. */
export async function pack(files) {
  const bytes = await pipe(new TextEncoder().encode(JSON.stringify(files)), new CompressionStream('deflate-raw'));
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function unpack(word) {
  const bytes = Uint8Array.from(atob(word.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
  if (bytes.length > 200_000) throw new Error('This link is too long.');
  const files = JSON.parse(new TextDecoder().decode(await pipe(bytes, new DecompressionStream('deflate-raw'))));
  const out = {};
  for (const [name, text] of Object.entries(files)) if (/^[\w./-]{1,60}$/.test(name) && !name.includes('..') && typeof text === 'string') out[name] = text;
  if (!out['night.txt']) throw new Error('This link does not hold a night.');
  return out;
}
