// The account: the second front door of every site. Whoever has a key to it does
// not need the site at all. This is the part of api.cloudflare.com that the lessons
// need, with the real paths and the real answers, and the book in which everything
// that anybody does here is written down.

import { Response } from './http.js';
import { covers } from './edge/rules.js';

export const ACCOUNT = '4f1c9a7e5b2d48c3a6e0917d3f8b25c4';
export const ZONE = '9b0e2f7d61a84c35b7d2e8f04a1c6935';
export const API = 'https://api.cloudflare.com/client/v4';

/** What a key can open, and the words of the permissions that open it. */
export const ROOMS = [
  { id: 'code', name: 'The programs', short: '/workers/scripts', group: 'Workers Scripts' },
  { id: 'data', name: 'The database', short: '/d1/database', group: 'D1' },
  { id: 'files', name: 'The buckets', short: '/r2/buckets', group: 'Workers R2 Storage' },
  { id: 'dns', name: 'The DNS', short: '/dns_records', group: 'DNS' },
  { id: 'keys', name: 'The other keys', short: '/tokens', group: 'Account API Tokens' },
  { id: 'book', name: 'The audit log', short: '/logs/audit', group: 'Account Settings' },
];
/** Permissions have a name for people and a number for machines. These numbers are in Cloudflare's docs. */
export const IDS = { e086da7e2179491d91ee5f35b3ca210a: 'Workers Scripts Write', '6a018a9f2fc74eb6b293b0c548f38b39': 'Workers R2 Storage Bucket Item Read' };
export const KNOWN = [...ROOMS.flatMap((r) => [`${r.group} Read`, `${r.group} Write`]), 'Workers R2 Storage Bucket Item Read', 'Workers R2 Storage Bucket Item Write', 'Zone Read', 'Zone WAF Write', 'Workers Routes Write', 'Workers KV Storage Read', 'Workers KV Storage Write'];

const said = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const yes = (result, status = 200) => said(status, { success: true, errors: [], messages: [], result });
const no = (status, code, message) => said(status, { success: false, errors: [{ code, message }], messages: [], result: null });

export class Account {
  log = [];
  tokens = [];

  constructor(world, { secrets = {}, home } = {}) {
    Object.assign(this, { world, planet: world.planet, home });
    for (const t of world.zone.tokens ?? []) this.add({ ...t, secret: secrets[t.key], by: 'Tomás' });
  }

  add({ key, name, permissions, ips = [], not = [], until = null, from = null, secret, by }) {
    const t = { id: this.planet.uuid().replaceAll('-', ''), key, name, permissions, ips, not, until, from, by, born: this.planet.now, gone: null, secret: secret ?? `cfat_${this.planet.uuid().replaceAll('-', '')}` };
    this.tokens.push(t);
    return t;
  }
  /** Somebody in the dashboard takes a key out of the world. Within a second it opens nothing. */
  revoke(name, by = 'Tomás') {
    for (const t of this.tokens) if (!t.gone && (t.name === name || t.key === name || t.id === name)) {
      t.gone = this.planet.now;
      this.write({ type: 'delete', what: 'Delete a token', product: 'api_tokens', id: t.name, method: 'DELETE', uri: `/accounts/${ACCOUNT}/tokens/${t.id}` }, { context: 'dash', email: by });
      this.planet.event('note', { text: `${by} deletes the key “${t.name}”` });
    }
  }

  /** A line in the audit log, in the shape in which Cloudflare gives it to you. */
  write({ type, what, product, id, method, uri, status = 200 }, { context, email, token, ip = this.home, agent, ray } = {}) {
    this.log.push({
      at: this.planet.now,
      action: { type, description: what, result: status < 400 ? 'success' : 'failure', time: new Date(this.planet.start + this.planet.now).toISOString() },
      actor: { type: token ? 'account' : 'user', context, ...(email && { email }), ip_address: ip, ...(token && { token_id: token.id, token_name: token.name }) },
      resource: { product, type: product, id },
      raw: { method, uri, status_code: status, user_agent: agent, cf_ray_id: ray },
    });
  }

  /** One request to the API. `who` is the visitor: the API sees where a request comes from. */
  async handle(request, _, who = {}) {
    const url = new URL(request.url);
    const path = url.pathname.replace('/client/v4', '');
    const secret = /^Bearer\s+(\S+)/i.exec(request.headers.get('authorization') ?? '')?.[1];
    const token = this.tokens.find((t) => t.secret === secret);
    const now = this.planet.start + this.planet.now;
    const ip = who.ip;
    const alive = token && !token.gone && !(token.until && Date.parse(token.until) <= now) && !(token.from && Date.parse(token.from) > now);
    if (!secret) return no(400, 9106, 'Missing X-Auth-Key, X-Auth-Email or Authorization headers');
    if (!alive) return no(401, 1000, 'Invalid API Token');

    // To ask if a key is real is always allowed, also from the wrong place.
    const at = path.replace(`/accounts/${ACCOUNT}`, '').replace(`/zones/${ZONE}`, '');
    if (at === '/tokens/verify') return yes({ id: token.id, status: 'active', ...(token.until && { expires_on: token.until }) });

    const room = ROOMS.find((r) => at.startsWith(r.short));
    if (!room) return no(404, 7003, `Could not route to ${path}, perhaps your object identifier is invalid?`);
    const writes = request.method !== 'GET';
    const body = request.payload || writes ? await request.json().catch(() => ({})) : {};
    // A question to the database is sent with POST. If it only reads, reading is enough.
    const reads = !writes || (room.id === 'data' && /^\s*(select|pragma|with)\b/i.test(body.sql ?? ''));
    const note = (status, type, what, id) => this.write({ type, what, product: { code: 'workers', data: 'd1', files: 'r2', dns: 'dns', keys: 'api_tokens', book: 'audit_logs' }[room.id], id, method: request.method, uri: path, status }, { context: 'api_token', token, ip, agent: request.headers.get('user-agent'), ray: request.headers.get('cf-ray') ?? undefined });

    const place = (!token.ips.length || token.ips.some((n) => covers(n, ip))) && !token.not.some((n) => covers(n, ip));
    if (!place) {
      note(403, writes ? 'update' : 'view', `Refused: this key does not work from ${ip}`, room.short);
      return no(403, 9109, `Cannot use the access token from location: ${ip}`);
    }
    const may = token.permissions.some((p) => p.startsWith(room.group) && (/Write$/.test(p) || reads));
    if (!may) {
      note(403, writes ? 'update' : 'view', 'Refused: the key has no permission for this', room.short);
      return no(403, 10000, 'Authentication error');
    }
    return this[room.id](at.slice(room.short.length), { url, body, writes, note, token, who, method: request.method });
  }

  // ------------------------------------------------------------- the rooms ---

  code(rest, { body, writes, note }) {
    const name = rest.slice(1);
    const { workers } = this.world.runtime;
    if (!writes) return note(200, 'view', 'List the Workers', '*'), yes([...workers.keys()].map((id) => ({ id })));
    if (!workers.has(name)) return no(404, 10007, 'This Worker does not exist on your account.');
    note(200, 'update', 'Deploy a Worker', name);
    this.world.deploy(body.files ?? {}, { tag: body.tag });
    return yes({ id: name });
  }

  data(rest, { body, writes, note }) {
    const { d1 } = this.world.runtime;
    const names = Object.keys(this.world.runtime.resources.d1 ?? {});
    if (!writes) return note(200, 'view', 'List the databases', '*'), yes(names.map((name) => ({ uuid: name, name })));
    const name = rest.split('/')[1];
    if (!names.includes(name) && !d1.has(name)) return no(404, 7404, `The database ${name} could not be found`);
    note(200, /^\s*(select|pragma|with)\b/i.test(body.sql) ? 'view' : 'update', 'Query a database', name);
    try {
      return yes([{ success: true, results: this.world.query(name, body.sql, body.params) }]);
    } catch (e) {
      return no(400, 7500, String(e.message));
    }
  }

  files(rest, { note }) {
    const buckets = Object.entries(this.world.runtime.resources.r2 ?? {});
    const [, name, , ...key] = rest.split('/');
    if (!name) return note(200, 'view', 'List the buckets', '*'), yes({ buckets: buckets.map(([id]) => ({ name: id })) });
    const bucket = buckets.find(([id]) => id === name);
    if (!bucket) return no(404, 10006, 'The specified bucket does not exist.');
    const all = Object.entries(bucket[1].files ?? {});
    if (!key.length) return note(200, 'view', 'List the files of a bucket', name), yes(all.map(([k, f]) => ({ key: k, size: String(f.body ?? f).length })));
    const file = all.find(([k]) => k === decodeURIComponent(key.join('/')));
    if (!file) return no(404, 10007, 'The specified key does not exist.');
    note(200, 'view', 'Read a file', `${name}/${file[0]}`);
    return new Response(String(file[1].body ?? file[1]), { status: 200, headers: { 'content-type': 'text/plain' } });
  }

  dns(rest, { body, writes, note }) {
    const { records } = this.world.zone;
    if (!writes) return note(200, 'view', 'List the DNS records', '*'), yes(records.map(({ type, name, content, proxied }) => ({ type, name, content, proxied })));
    const r = { proxied: false, ttl: 1, ...body };
    note(200, 'create', 'Create a DNS record', r.name);
    records.push(r);
    this.planet.event('dns.change', { name: r.name, text: `Somebody creates the record ${r.name}` });
    return yes(r);
  }

  keys(rest, { body, method, note, token }) {
    const id = rest.slice(1);
    const show = (t) => ({ id: t.id, name: t.name, status: t.gone ? 'disabled' : 'active', issued_on: new Date(this.planet.start + t.born).toISOString(), ...(t.until && { expires_on: t.until }) });
    if (method === 'GET') return note(200, 'view', 'List the tokens', '*'), yes(this.tokens.filter((t) => !t.gone).map(show));
    if (method === 'DELETE') {
      const t = this.tokens.find((x) => x.id === id);
      if (!t) return no(404, 1003, 'Token not found');
      t.gone = this.planet.now;
      note(200, 'delete', 'Delete a token', t.name);
      return yes({ id });
    }
    // Nobody can make a key that opens more than their own.
    const t = this.add({ key: body.name, name: body.name, permissions: token.permissions, until: body.expires_on, by: token.name });
    note(200, 'create', 'Create a token', t.name);
    this.planet.event('note', { text: `A new key appears: “${t.name}”` });
    return yes({ ...show(t), value: t.secret });
  }

  book(rest, { note }) {
    const { log } = this;
    note(200, 'view', 'Read the audit log', '*');
    return yes(log.map(({ at, ...entry }) => entry));
  }

  toJSON() {
    return { log: this.log, tokens: this.tokens.map(({ secret, ...t }) => ({ ...t, secret: `${secret.slice(0, 9)}…` })) };
  }
}
