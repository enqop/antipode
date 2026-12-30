// The two kinds of configuration that a site on Cloudflare has: wrangler.jsonc
// for the Workers, and Terraform for everything around them. Both are read here
// as they are, so what works in a lesson works on a real account.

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
      zone.rulesets.push({ phase: a.phase, rules: (a.rules ?? []).map((x) => ({ ...x, line: at })) });
      for (const x of a.rules ?? []) {
        if (!x.expression) line(r, 'Every rule needs an expression.');
        if (a.phase === 'http_ratelimit' && !x.ratelimit) line(r, 'A rate limiting rule needs a ratelimit = { … }.');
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
      for (const l of list) if (!l.service) line(r, `Every line of ingress needs a service, such as "http://localhost:8080".`);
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

/** Wrangler's own complaints about a configuration, the ones people meet first. */
export function complaints(config, files, folder) {
  const out = [];
  for (const k of Object.keys(config)) {
    if (KEYS.has(k)) continue;
    const near = [...KEYS].find((x) => distance(x, k) <= 2);
    // A name that is only new stays without a word: the list below will always be a little old.
    if (near) out.push(`Wrangler does not know "${k}". Did you mean "${near}"?`);
  }
  const { mode, region, host, hostname } = config.placement ?? {};
  if (config.placement && !region && !host && !hostname && !['smart', 'off', 'targeted'].includes(mode)) out.push(`"placement" needs "mode": "smart", or a "region" such as "aws:us-east-1".`);
  const dir = config.assets?.directory;
  if (folder && dir !== undefined && dir.replace(/^\.\//, '').replace(/\/$/, '') !== folder) out.push(`The folder "${dir}" in "assets" does not exist. Yours is called "./${folder}".`);
  if (!config.name) out.push('"name" is missing. Every Worker needs one.');
  if (!config.compatibility_date) out.push('"compatibility_date" is missing. It decides which version of the rules your code runs by.');
  if (config.main && files[config.main] == null) out.push(`"main" is ${config.main}, but there is no such file.`);
  for (const b of config.durable_objects?.bindings ?? []) {
    if (!b.script_name && !config.exports?.[b.class_name] && !(config.migrations ?? []).some((m) => [...(m.new_sqlite_classes ?? []), ...(m.new_classes ?? [])].includes(b.class_name))) {
      out.push(`${b.class_name} is bound but not declared. Add it to "exports", so that Cloudflare knows to create it.`);
    }
  }
  return out;
}
