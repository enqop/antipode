// The two kinds of configuration that a site on Cloudflare has: wrangler.jsonc
// for the Workers, and Terraform for everything around them. Both are read here
// as they are, so what works in a lesson works on a real account.

import { fact } from '../../facts/facts.js';
import { tokenize, lineOf } from './code.js';
import { IDS, KNOWN } from './account.js';
import { ConfigError, hcl, resolve } from './hcl.js';

export { ConfigError, hcl };

/** JSON with comments and commas at the end. */
export function jsonc(text, file = 'wrangler.jsonc') {
  const T = tokenize(text).filter((t) => t.type !== 'comment' && t.type !== 'space');
  let i = 0;
  const wrong = (say, t = T[i] ?? T.at(-1)) => {
    throw new ConfigError(say, file, t ? lineOf(text, t.at) : 1);
  };
  const value = () => {
    const t = T[i++];
    if (!t) wrong('This file ends too early.');
    if (t.text === '{') {
      const out = {};
      while (T[i]?.text !== '}') {
        const k = T[i++];
        if (!k) wrong('A { is never closed.');
        if (k.type !== 'string' || k.text[0] !== '"') wrong(`Names need double quotes: "${k.text}"`, k);
        if (T[i++]?.text !== ':') wrong(`After ${k.text} there should be a colon.`, k);
        out[JSON.parse(k.text)] = value();
        if (T[i]?.text === ',') i++;
        else if (T[i]?.text !== '}') wrong('There is a comma missing before this line.');
      }
      i++;
      return out;
    }
    if (t.text === '[') {
      const out = [];
      while (T[i]?.text !== ']') {
        if (!T[i]) wrong('A [ is never closed.');
        out.push(value());
        if (T[i]?.text === ',') i++;
        else if (T[i]?.text !== ']') wrong('There is a comma missing before this line.');
      }
      i++;
      return out;
    }
    if (t.text === '-' && T[i]?.type === 'number') return -Number(T[i++].text);
    if (t.type === 'string' || t.type === 'number' || ['true', 'false', 'null'].includes(t.text)) {
      try {
        return JSON.parse(t.text);
      } catch {
        wrong(`${t.text} is not written the way JSON wants it. Texts need "double quotes".`, t);
      }
    }
    return wrong(`${t.text} does not belong here.`, t);
  };
  const out = value();
  if (T[i]) wrong(`${T[i].text} does not belong here. The file should end after the last }.`);
  return out;
}

// -------------------------------------------------------------- Terraform ---

/** What an Access application can stand in front of. */
const DESTINATIONS = ['public', 'private', 'via_mcp_server_portal', 'worker', 'preview_worker', 'all_workers', 'all_preview_workers'];

/** What a Terraform file does to a zone, for the resources that the simulation knows. */
export const terraform = (text, file = 'zone.tf', given) => {
  const blocks = resolve(hcl(text, file), given, file);
  const zone = zoneOf(blocks.filter((b) => b.block === 'resource'), file);
  if (zone.tokens) keysOf(zone.tokens, blocks.filter((b) => b.block === 'data'), file);
  return zone;
};

/**
 * What a key may do, from where, and until when. A permission is written with its
 * number, or with the name of a "data" block that looks the number up.
 */
function keysOf(tokens, data, file) {
  const names = new Map(data.map((d) => [d.labels.join('.'), d]));
  for (const t of tokens) {
    const wrong = (say) => {
      throw new ConfigError(say, file, t.line);
    };
    const groups = (t.policies ?? []).flatMap((p) => (p.effect === 'deny' ? [] : p.permission_groups ?? []));
    if (!groups.length) wrong(`The key "${t.name}" may do nothing at all. It needs policies = [{ effect = "allow", permission_groups = [ … ], resources = … }].`);
    t.permissions = groups.map((g) => {
      if (typeof g.id === 'string') return IDS[g.id] ?? wrong(`There is no permission with the number ${g.id}.`);
      const d = names.get(/^data\.([\w-]+\.[\w-]+)/.exec(g.id?.ref ?? '')?.[1]);
      if (!d) wrong(`${g.id?.ref ?? 'A permission'} is not in this file.`);
      if (!KNOWN.includes(d.name)) {
        const near = KNOWN.filter((k) => k.split(' ')[0] === String(d.name).split(' ')[0]);
        throw new ConfigError(`There is no permission called "${d.name}".${near.length ? ` There is ${near.map((k) => `"${k}"`).join(', ')}.` : ''}`, file, d.line);
      }
      return d.name;
    });
    const ip = t.condition?.request_ip ?? {};
    Object.assign(t, { ips: ip.in ?? [], not: ip.not_in ?? [], until: t.expires_on ?? null, from: t.not_before ?? null });
    if (t.until && Number.isNaN(Date.parse(t.until))) wrong(`expires_on is a moment, written like this: "2027-01-31T00:00:00Z".`);
  }
}

/** Written with an "or": "a", "b" or "c". */
const either = (list) => list.map((x) => `"${x}"`).join(', ').replace(/, ("[^"]*")$/, ' or $1');

/** The row of gates that a request passes. A ruleset belongs to one of them.
 *  developers.cloudflare.com/ruleset-engine/reference/phases-list */
const PHASES = `ddos_l4 ddos_l7 magic_transit magic_transit_managed magic_transit_ratelimit magic_transit_ids_managed
  http_request_sanitize http_request_dynamic_redirect http_request_transform http_config_settings http_request_origin http_request_firewall_custom http_ratelimit
  http_request_firewall_managed http_request_sbfm http_request_redirect http_request_late_transform http_request_cache_settings http_request_snippets http_request_cloud_connector
  http_response_firewall_custom http_custom_errors http_response_headers_transform http_response_compression http_response_firewall_managed http_log_custom_fields`.split(/\s+/);
/** What a rule may do. A word that Cloudflare does not know must not pass for a rule that works. */
const STOPS = ['block', 'managed_challenge', 'js_challenge', 'challenge', 'log'];
const ACTIONS = {
  http_request_firewall_custom: [...STOPS, 'skip'], http_ratelimit: STOPS, http_request_firewall_managed: ['execute', 'skip'],
  http_request_cache_settings: ['set_cache_settings'], http_request_dynamic_redirect: ['redirect'],
};
const DECISIONS = ['allow', 'deny', 'non_identity', 'bypass'];
/** For how many seconds a rate limit can count. Which of them you may use depends on the plan. */
const PERIODS = fact('ratelimit.periods').v;

/** What is wrong with the service in a line of a tunnel, or null. The list is the one in Cloudflare's docs. */
function unserved(service) {
  if (/^(http_status:[1-5]\d\d|bastion|hello_world|unix(\+tls)?:.+)$/.test(service)) return null;
  const [, scheme, host, path] = /^([a-z]+):\/\/([^/]+)(\/.*)?$/i.exec(service) ?? [];
  if (!scheme) return `cloudflared cannot use "${service}". It has to know how to speak to the program, so write that in front: "http://${/^[\w.-]+(:\d+)?$/.test(service) ? service : 'localhost:8080'}".`;
  if (!['http', 'https', 'tcp', 'ssh', 'rdp', 'smb'].includes(scheme)) return `cloudflared does not know "${scheme}://". For a website it is "http://${host}".`;
  if (path && path !== '/') return `A service in a tunnel is a program and not a page, so it ends after the port: "${scheme}://${host}".`;
  return null;
}

export function zoneOf(resources, file = 'zone.tf') {
  const zone = { records: [], rulesets: [], access: [], unknown: [] };
  const policies = new Map();
  const line = (r, say) => {
    throw new ConfigError(say, file, r.line);
  };
  for (const r of resources) if (r.labels[0] === 'cloudflare_zero_trust_access_policy') policies.set(r.labels[1], r);

  for (const r of resources) {
    const [type, name] = r.labels;
    const { blocks = [], block, labels, line: at, ...a } = r;
    if (blocks.length) line(blocks[0], `In version 5 of the provider this is written with an equals sign: ${blocks[0].block} = ${blocks[0].block === 'rules' ? '[{ … }]' : '{ … }'}`);
    if (type === 'cloudflare_dns_record') {
      for (const k of ['name', 'type', 'ttl']) if (a[k] == null) line(r, `cloudflare_dns_record "${name}" needs ${k}.`);
      zone.records.push({ ...a, content: typeof a.content === 'object' ? a.content.ref : a.content });
      if (/cfargotunnel/.test(JSON.stringify(a.content))) zone.records.at(-1).content = 'quieto.cfargotunnel.com';
    } else if (type === 'cloudflare_zone_setting') {
      const on = a.value === 'on' ? true : a.value === 'off' ? false : a.value;
      zone[a.setting_id === 'ssl' ? 'ssl' : a.setting_id] = a.setting_id === 'ssl' ? a.value : on;
      if (a.setting_id === 'ssl' && !['off', 'flexible', 'full', 'strict', 'origin_pull'].includes(a.value)) line(r, 'ssl can be "off", "flexible", "full" or "strict".');
    } else if (type === 'cloudflare_ruleset') {
      if (!a.phase) line(r, `cloudflare_ruleset "${name}" needs a phase.`);
      if (typeof a.phase === 'string' && !PHASES.includes(a.phase)) {
        const near = PHASES.map((x) => [distance(x, a.phase), x]).sort((x, y) => x[0] - y[0])[0];
        line(r, `There is no phase called "${a.phase}".${near[0] <= 6 ? ` Did you mean "${near[1]}"?` : ''}`);
      }
      zone.rulesets.push({ phase: a.phase, rules: (a.rules ?? []).map((x) => ({ ...x, line: at })) });
      for (const x of a.rules ?? []) {
        if (!x.expression) line(r, 'Every rule needs an expression.');
        const can = ACTIONS[a.phase];
        if (can && !can.includes(x.action)) line(r, `${x.action == null ? 'Every rule needs an action.' : `A rule in this phase cannot do "${x.action}".`} Here, action can be ${either(can)}.`);
        const over = x.action === 'execute' ? x.action_parameters?.overrides : null;
        for (const o of [over, ...(over?.rules ?? []), ...(over?.categories ?? [])]) if (o?.action != null && !STOPS.includes(o.action)) line(r, `The managed rules cannot do "${o.action}". Here, action can be ${either(STOPS)}.`);
        if (a.phase !== 'http_ratelimit') continue;
        const { ratelimit: l } = x;
        if (!l) line(r, 'A rate limiting rule needs a ratelimit = { … }.');
        if (!PERIODS.includes(l.period)) line(r, `period is ${l.period ?? 'missing'}. It is a number of seconds, and Cloudflare can only count for one of these: ${PERIODS.join(', ')}. On the free plan, it is always 10.`);
        if (!(l.requests_per_period > 0) && !(l.score_per_period > 0)) line(r, 'A rate limit needs requests_per_period, which is how many requests are still fine. It has to be 1 or more.');
        if (l.mitigation_timeout != null && !(l.mitigation_timeout >= 0 && l.mitigation_timeout <= 86400)) line(r, `mitigation_timeout is ${l.mitigation_timeout}. It says for how many seconds somebody has to wait, and that can be a day at most: 86400.`);
      }
    } else if (type === 'cloudflare_tiered_cache') zone.tiered = a.value === 'on';
    else if (type === 'cloudflare_bot_management') zone.bot_fight_mode = a.fight_mode === true;
    else if (type === 'cloudflare_zero_trust_access_application') {
      zone.access.push({
        name: a.name, domain: a.domain ?? '', destinations: a.destinations, mfa: a.mfa_config,
        policies: (a.policies ?? []).map((p) => {
          const id = /cloudflare_zero_trust_access_policy\.(\w+(?:\[[^\]]*\])?)/.exec(p.id?.ref ?? '')?.[1];
          const q = id ? policies.get(id) : p;
          if (!q) line(r, `There is no cloudflare_zero_trust_access_policy "${id}" in this file.`);
          if (!DECISIONS.includes(q.decision)) line(q === p ? r : q, `The decision of the policy${q.name ? ` "${q.name}"` : ''} is ${q.decision == null ? 'missing' : `"${q.decision}"`}. It can be ${either(DECISIONS)}.${/block|reject|refuse/.test(q.decision) ? ' To keep somebody out, write "deny".' : ''}`);
          return { name: q.name, decision: q.decision, precedence: p.precedence, include: q.include, require: q.require, exclude: q.exclude, mfa: q.mfa_config };
        }),
      });
      for (const d of a.destinations ?? []) if (!DESTINATIONS.includes(d.type)) line(r, `A destination can be of type ${DESTINATIONS.map((x) => `"${x}"`).join(', ')}.`);
    } else if (type === 'cloudflare_managed_transforms') {
      zone.transforms = new Set([...(a.managed_request_headers ?? []), ...(a.managed_response_headers ?? [])].filter((x) => x.enabled).map((x) => x.id));
    } else if (type === 'cloudflare_leaked_credential_check') zone.leaked_check = a.enabled === true;
    else if (type === 'cloudflare_account_token') {
      for (const k of ['account_id', 'name', 'policies']) if (a[k] == null) line(r, `cloudflare_account_token "${name}" needs ${k}.`);
      (zone.tokens ??= []).push({ ...a, key: name, line: at });
    } else if (type === 'cloudflare_zero_trust_tunnel_cloudflared_config') {
      const list = a.config?.ingress ?? [];
      if (!list.length) line(r, 'A tunnel needs config = { ingress = [ … ] }: which name leads to which program.');
      for (const l of list) {
        if (!l.service) line(r, 'Every line of ingress needs a service, such as "http://localhost:8080".');
        const why = typeof l.service === 'string' && unserved(l.service);
        if (why) line(r, why);
      }
      if (list.at(-1).hostname || list.at(-1).path) line(r, 'The last line of ingress must fit everything, so it has no hostname. Most people write { service = "http_status:404" }.');
      zone.ingress = list;
    } else if (!/^cloudflare_(zero_trust_access_policy|zone|zero_trust_tunnel|worker|r2|kv|d1|queue|list|turnstile)/.test(type)) zone.unknown.push(type);
  }
  return zone;
}

/** Every name that may stand at the top of wrangler.jsonc. */
const KEYS = new Set(`$schema name main compatibility_date compatibility_flags account_id workers_dev preview_urls route routes dev tsconfig triggers usage_model
  limits observability placement assets site rules find_additional_modules base_dir preserve_file_names minify keep_names no_bundle build define alias upload_source_maps
  vars secrets kv_namespaces r2_buckets d1_databases durable_objects migrations exports queues services ai ai_search ai_search_namespaces vectorize hyperdrive workflows browser images media
  analytics_engine_datasets send_email mtls_certificates dispatch_namespaces tail_consumers streaming_tail_consumers logpush version_metadata pipelines secrets_store_secrets ratelimits
  containers cloudchamber unsafe unsafe_hello_world worker_loaders vpc_services vpc_networks stream flagship wasm_modules text_blobs data_blobs env previews cache python_modules
  legacy_env send_metrics first_party_worker compliance_region pages_build_output_dir federated_credentials legacy_assets jsx_factory jsx_fragment artifacts access`.split(/\s+/));
/** How many letters are different. */
function distance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) row = row.reduce((out, _, j) => (out.push(j ? Math.min(row[j] + 1, out[j - 1] + 1, row[j - 1] + (a[i - 1] !== b[j - 1])) : i), out), []);
  return row.at(-1);
}

/** What kind of thing belongs under a name. Without this, one wrong bracket would break everything that reads the list. */
const LISTS = ['kv_namespaces', 'r2_buckets', 'd1_databases', 'vectorize', 'hyperdrive', 'workflows', 'services', 'ratelimits', 'send_email', 'analytics_engine_datasets', 'federated_credentials', 'migrations'];
const GROUPS = ['durable_objects', 'queues', 'exports', 'assets', 'ai', 'vars', 'placement', 'observability', 'limits', 'triggers', 'version_metadata', 'cache', 'previews', 'secrets'];
const PARTS = { durable_objects: ['bindings'], queues: ['producers', 'consumers'] };
/** The name that each entry of a list needs, because the rest of the world finds it by this name. */
const NAMED = { kv_namespaces: 'binding', r2_buckets: 'binding', d1_databases: 'binding', vectorize: 'binding', hyperdrive: 'binding', workflows: 'binding', services: 'binding', ratelimits: 'name', send_email: 'name', analytics_engine_datasets: 'binding', federated_credentials: 'binding', 'durable_objects.bindings': 'name', 'queues.producers': 'binding', 'queues.consumers': 'queue' };
const TEXTS = ['name', 'main', 'compatibility_date'];
const group = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const written = (v) => (v === undefined ? 'nothing' : JSON.stringify(v).slice(0, 40));

/** The line that a complaint is about: the first name in quotes that is really there. */
export function about(text, say) {
  for (const [, name] of say.matchAll(/"([\w.]+)"/g)) {
    const at = text.indexOf(`"${name.split('.').at(-1)}"`);
    if (at >= 0) return lineOf(text, at);
  }
  return 1;
}

/** Readable JSON can still hold a text where a list should be. Says so, one sentence for each. */
export function shapes(config) {
  if (!group(config)) return [`wrangler.jsonc should hold one pair of braces with your settings inside, { "name": … }. Here it is ${written(config)}.`];
  const out = [];
  const list = (path, v) => {
    if (v === undefined) return;
    if (!Array.isArray(v)) return void out.push(`"${path}" should be a list, [ … ], and not ${written(v)}.`);
    const key = NAMED[path];
    for (const x of v) {
      if (!group(x)) out.push(`Every entry of "${path}" should stand in braces, { … }. ${written(x)} does not.`);
      else if (key && typeof x[key] !== 'string') out.push(`Every entry of "${path}" needs "${key}", a name in double quotes.`);
    }
  };
  for (const k of TEXTS) if (config[k] !== undefined && typeof config[k] !== 'string') out.push(`"${k}" should be a text in double quotes, and not ${written(config[k])}.`);
  for (const k of LISTS) list(k, config[k]);
  for (const k of GROUPS) {
    if (config[k] === undefined) continue;
    if (!group(config[k])) out.push(`"${k}" should stand in braces, { … }, and not be ${written(config[k])}.`);
    else for (const p of PARTS[k] ?? []) list(`${k}.${p}`, config[k][p]);
  }
  const { crons } = group(config.triggers) ? config.triggers : {};
  if (crons !== undefined && !(Array.isArray(crons) && crons.every((c) => typeof c === 'string'))) out.push('"crons" should be a list of texts, such as ["0 9 * * *"].');
  if (config.routes !== undefined && !Array.isArray(config.routes)) out.push(`"routes" should be a list, [ … ], and not ${written(config.routes)}.`);
  for (const r of [config.routes ?? [], config.route ?? []].flat()) if (typeof r !== 'string' && typeof r?.pattern !== 'string') out.push(`A route is a text such as "quieto.example/*", or { "pattern": "…" }. ${written(r)} is neither.`);
  if (config.exports && group(config.exports)) for (const [k, v] of Object.entries(config.exports)) if (!group(v)) out.push(`"${k}" in "exports" should stand in braces, { "type": "durable-object", … }.`);
  return out;
}

/** Wrangler's own complaints about a configuration, the ones people meet first. */
export function complaints(config, files, folder) {
  const out = shapes(config);
  if (out.length) return out;
  for (const k of Object.keys(config)) {
    if (KEYS.has(k)) continue;
    const near = [...KEYS].find((x) => distance(x, k) <= 2);
    // A name that is only new stays without a word: the list below will always be a little old.
    if (near) out.push(`Wrangler does not know "${k}". Did you mean "${near}"?`);
  }
  const { mode, region, host, hostname } = config.placement ?? {};
  if (config.placement && !region && !host && !hostname && !['smart', 'off', 'targeted'].includes(mode)) out.push(`"placement" needs "mode": "smart", or a "region" such as "aws:us-east-1".`);
  const dir = config.assets?.directory;
  if (dir !== undefined && typeof dir !== 'string') return [...out, '"directory" in "assets" should be a text in double quotes.'];
  if (folder && dir !== undefined && dir.replace(/^\.\//, '').replace(/\/$/, '') !== folder) out.push(`The folder "${dir}" in "assets" does not exist. Yours is called "./${folder}".`);
  if (!config.name) out.push('"name" is missing. Every Worker needs one.');
  if (!config.compatibility_date) out.push('"compatibility_date" is missing. It decides which version of the rules your code runs by.');
  if (config.main && files[config.main] == null) out.push(`"main" is ${config.main}, but there is no such file.`);
  for (const b of config.durable_objects?.bindings ?? []) {
    if (!b.script_name && !config.exports?.[b.class_name] && !(config.migrations ?? []).some((m) => [...(m.new_sqlite_classes ?? []), ...(m.new_classes ?? [])].includes(b.class_name))) {
      out.push(typeof b.class_name !== 'string' ? `The binding "${b.name}" needs "class_name", the name of your class.` : `${b.class_name} is bound but not declared. Add it to "exports", so that Cloudflare knows to create it.`);
    }
  }
  return out;
}
