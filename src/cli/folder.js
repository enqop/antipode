// Reads a project from the disk, more or less the way Wrangler does, and turns it
// into what the simulated planet understands: files, tables, static files, rules.
//
// Whatever had to be left out or invented is said in `notes`. A result that hides
// what is missing would be worse than none.

import { readFile, readdir, stat } from 'node:fs/promises';
import { createRequire } from 'node:module';
import * as nodeModule from 'node:module';
import { extname, join, posix, relative, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { about, jsonc, shapes, terraform, ConfigError } from '../sim/config.js';
import { hcl, wanted } from '../sim/hcl.js';
import { tokenize } from '../sim/code.js';
import { toml } from './toml.js';

const SKIP = new Set(['node_modules', '.git', '.wrangler', '.terraform', '.next', 'dist', 'build', 'coverage', '.claude', 'vendor']);
const TEXT = new Set(['.html', '.htm', '.css', '.js', '.mjs', '.json', '.txt', '.xml', '.svg', '.md', '.csv', '.webmanifest', '.map']);

/** Parts of Node.js that a Worker may use with the flag nodejs_compat, and that touch nothing. */
const NODE = ['assert', 'async_hooks', 'buffer', 'crypto', 'events', 'path', 'querystring', 'stream', 'string_decoder', 'url', 'util'];

/** Bindings that the simulation has. All others are named in the notes. */
const HAS = new Set(['kv_namespaces', 'r2_buckets', 'd1_databases', 'vectorize', 'queues', 'ratelimits', 'send_email', 'analytics_engine_datasets', 'hyperdrive', 'workflows', 'durable_objects', 'services', 'federated_credentials', 'ai', 'assets', 'version_metadata']);
const HAS_NOT = {
  browser: 'Browser Run', images: 'Images', pipelines: 'Pipelines', dispatch_namespaces: 'Workers for Platforms', secrets_store_secrets: 'Secrets Store', containers: 'Containers', mtls_certificates: 'client certificates',
  vpc_services: 'Workers VPC', vpc_networks: 'Workers VPC', stream: 'Stream', media: 'Media Transformations', worker_loaders: 'Dynamic Workers', logfwdr: 'logfwdr', tail_consumers: 'Tail Workers', ai_search: 'AI Search', ai_search_namespaces: 'AI Search',
};

const exists = (path) => stat(path).then(() => true, () => false);
const text = (path) => readFile(path, 'utf8');

async function* walk(dir, base = dir) {
  for (const e of (await readdir(dir, { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name))) {
    if (e.name.startsWith('.') || SKIP.has(e.name)) continue;
    const path = join(dir, e.name);
    if (e.isDirectory()) yield* walk(path, base);
    else if (e.isFile()) yield relative(base, path).split(sep).join('/');
  }
}

/** Everything that the simulation needs to know about a folder. */
export async function readFolder(folder, { env, seed, domain } = {}) {
  const root = resolve(folder);
  if (!(await stat(root).catch(() => null))?.isDirectory()) throw new ConfigError(`There is no folder ${folder}.`, folder);
  const notes = [];
  const out = { root, files: {}, notes, resources: {}, zone: {}, secrets: {} };

  let config = null;
  for (const name of ['wrangler.jsonc', 'wrangler.json', 'wrangler.toml']) {
    if (!(await exists(join(root, name)))) continue;
    const source = await text(join(root, name));
    config = name.endsWith('.toml') ? toml(source, name) : jsonc(source, name);
    sound(config, name, source);
    out.configFile = name;
    break;
  }
  if (config && env) {
    if (!config.env?.[env]) throw new ConfigError(`There is no environment "${env}" in ${out.configFile}. It has ${Object.keys(config.env ?? {}).join(', ') || 'none'}.`, out.configFile);
    config = { ...config, name: `${config.name}-${env}`, ...config.env[env] };
  }

  if (config) {
    if (env) sound(config, out.configFile);
    await code(root, config, out);
    await stores(root, config, out, seed);
    config = tidy(config, out);
    out.files['wrangler.jsonc'] = JSON.stringify(config, null, 2);
  }
  out.config = config;
  await rules(root, out);
  if (await exists(join(root, 'night.txt'))) out.files['night.txt'] = await text(join(root, 'night.txt'));

  if (!config && !out.files['zone.tf'] && !out.files['night.txt']) throw new ConfigError(`${folder} has no wrangler.jsonc, no Terraform files and no night.txt. What should run?`, folder);
  out.zone.name = domain ?? nameOf(config, out) ?? 'quieto.example';
  // A Worker with one name of its own: then /about is an address there.
  const [own] = hosts(config);
  if (own && !domain && own !== out.zone.name) out.zone.front = own;
  out.config = config;
  return out;
}

/** A text where a list should be would break everything that comes later. */
function sound(config, file, source = '') {
  const [wrong] = shapes(config);
  if (wrong) throw new ConfigError(wrong.replaceAll('wrangler.jsonc', file), file, about(source, wrong));
}

// -------------------------------------------------------------------- code ---

/** `import … from "x"`, `export … from "x"`, `import "x"`. */
const imports = (source) => [...source.matchAll(/(?:^|[;}\s])(?:import|export)\s+(?:[^'"()`;]*?\sfrom\s+)?["']([^"'\n]+)["']/g)].map((m) => m[1]);
const outside = (name) => !/^[./]/.test(name);
const known = (name) => name.startsWith('cloudflare:') || NODE.includes(name.replace(/^node:/, '')) || name === 'pg';

async function code(root, config, out) {
  if (!config.main) return;
  const main = posix.normalize(config.main.replace(/\\/g, '/').replace(/^\.\//, ''));
  if (!(await exists(join(root, main)))) throw new ConfigError(`"main" is ${config.main}, but there is no such file.${/^\.?(dist|build|\.svelte-kit|\.output)/.test(main) ? ' Build the project first.' : ''}`, out.configFile);

  // First the simple way: files that import each other, and nothing from npm.
  const files = new Map();
  const line = [main];
  let hard = null;
  while (line.length && !hard) {
    const path = line.pop();
    if (files.has(path)) continue;
    const source = await text(join(root, path));
    files.set(path, source);
    if (/\.[jt]sx$/.test(path)) hard = `${path} contains JSX`;
    if (!/\.m?[jt]s$/.test(path)) continue;
    for (const name of imports(source)) {
      if (outside(name)) {
        if (!known(name)) hard ??= `${path} needs the package ${name}`;
        continue;
      }
      const at = posix.normalize(posix.join(posix.dirname(path), name));
      const found = (await Promise.all([at, at.replace(/\.js$/, '.ts'), ...['.ts', '.js', '.mjs', '.tsx', '/index.ts', '/index.js'].map((e) => at + e)].map(async (p) => ((await stat(join(root, p)).catch(() => null))?.isFile() ? p : null)))).find(Boolean);
      if (!found) throw new ConfigError(`${path} imports ${name}, and there is no such file.`, path);
      line.push(found);
    }
  }

  if (hard) return pack(root, main, config, out, hard);
  for (const [path, source] of files) {
    if (!/\.m?ts$/.test(path)) out.files[path] = source;
    else {
      const js = strip(source, path);
      out.files[path.replace(/ts$/, 'js')] = js;
      if (path === main) config.main = path.replace(/ts$/, 'js');
    }
  }
  if (!/\.m?ts$/.test(main)) config.main = main;
  // An import that names the .ts file has to find it, too.
  for (const [path, source] of Object.entries(out.files)) if (/\.m?js$/.test(path)) out.files[path] = source.replace(/(from\s+["']\.[^"'\n]*?)\.ts(["'])/g, '$1.js$2');
}

function strip(source, path) {
  if (!nodeModule.stripTypeScriptTypes) throw new ConfigError(`${path} is TypeScript. For that you need Node.js 22.13 or newer.`, path);
  const quiet = process.emitWarning;
  process.emitWarning = () => {};
  try {
    try {
      return nodeModule.stripTypeScriptTypes(source); // leaves every line where it was
    } catch {
      return nodeModule.stripTypeScriptTypes(source, { mode: 'transform' }); // enums and such
    }
  } catch (e) {
    throw new ConfigError(e.message.split('\n')[0], path);
  } finally {
    process.emitWarning = quiet;
  }
}

/** With packages from npm, it takes the tool that Wrangler uses, from the project itself. */
async function pack(root, main, config, out, why) {
  const near = createRequire(join(root, 'package.json'));
  let esbuild = null;
  for (const find of [() => near.resolve('esbuild'), () => createRequire(near.resolve('wrangler/package.json')).resolve('esbuild'), () => createRequire(near.resolve('vite/package.json')).resolve('esbuild')]) {
    try {
      esbuild = await import(pathToFileURL(find()).href);
      break;
    } catch {
      // Not here. Try the next place.
    }
  }
  if (!esbuild) throw new ConfigError(`${why}. To pack it, I need what Wrangler uses. Run “npm install” in ${root}, or “npm install --save-dev wrangler” if the project does not have it yet.`, main);
  const { build } = esbuild.default ?? esbuild;
  const result = await build({
    entryPoints: [join(root, main)], bundle: true, write: false, metafile: true, format: 'esm', target: 'es2022', platform: 'neutral', logLevel: 'silent', absWorkingDir: root,
    mainFields: ['workerd', 'worker', 'module', 'main'], conditions: ['workerd', 'worker', 'browser', 'import'], external: ['cloudflare:*', 'node:*', ...NODE, 'pg'],
    loader: { '.html': 'text', '.txt': 'text', '.sql': 'text', '.md': 'text', '.wasm': 'binary', '.bin': 'binary' }, define: { 'process.env.NODE_ENV': '"production"' }, alias: config.alias,
  }).catch((e) => {
    const m = e.errors?.[0];
    throw new ConfigError(m ? m.text : e.message, m?.location?.file ?? main, m?.location?.line);
  });
  config.main = 'worker.js';
  out.files['worker.js'] = result.outputFiles[0].text;
  out.own = await Promise.all(Object.keys(result.metafile.inputs).filter((p) => !/node_modules|^\.\.|^</.test(p) && /\.[mc]?[jt]sx?$/.test(p)).map((p) => text(join(root, p))));
  out.notes.push(`${why}, so everything was packed into one file. Line numbers in errors belong to that file.`);
}

// ------------------------------------------------------------------ stores ---

async function stores(root, config, out, seed) {
  for (const d of config.d1_databases ?? []) {
    const name = d.database_name ?? d.binding;
    const parts = [];
    const dir = join(root, d.migrations_dir ?? 'migrations');
    if (await exists(dir)) for (const f of (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort()) parts.push(await text(join(dir, f)));
    else {
      const file = (await Promise.all(['schema.sql', 'db/schema.sql', 'sql/schema.sql', 'src/schema.sql'].map(async (f) => ((await exists(join(root, f))) ? f : null)))).find(Boolean);
      if (file) parts.push(await text(join(root, file)));
      else out.notes.push(`I found no migrations and no schema.sql for the database ${name}. It is empty.`);
    }
    if (seed) parts.push(await text(resolve(seed)));
    (out.resources.d1 ??= {})[name] = { schema: parts.join('\n;\n') };
  }
  const dir = config.assets?.directory;
  if (dir) {
    const at = join(root, dir);
    if (!(await exists(at))) out.notes.push(`The folder for static files, ${dir}, does not exist. Maybe it has to be built first.`);
    else {
      out.assets = {};
      for await (const f of walk(at)) {
        const { size } = await stat(join(at, f));
        out.assets[`/${f}`] = TEXT.has(extname(f)) && size < 300_000 ? await text(join(at, f)) : { size, kind: 'a file' };
      }
    }
  }
}

// ------------------------------------------------------------------- config ---

/** Say what is missing, and invent what must not be read. */
function tidy(config, out) {
  // Only what somebody here has written, and without the comments.
  const all = (out.own ?? Object.entries(out.files).filter(([p]) => /\.m?js$/.test(p)).map(([, s]) => s)).map((s) => tokenize(s).filter((t) => t.type !== 'comment').map((t) => t.text).join('')).join('\n');
  const bound = new Set(Object.keys(config.vars ?? {}));
  for (const [k, v] of Object.entries(config)) {
    for (const b of [v?.bindings ?? v?.producers ?? v].flat()) for (const n of [b?.binding, b?.name]) if (typeof n === 'string') bound.add(n);
    if (HAS_NOT[k] && !HAS.has(k)) out.notes.push(`${HAS_NOT[k]} is not in the simulation. Whatever needs it will fail here, and not on Cloudflare.`);
  }
  // Keys: only their names are needed. This program never opens .env or .dev.vars.
  const asked = [...all.matchAll(/\benv\.([A-Z][A-Z0-9_]{2,})\b(\s*\??\.)?/g)].filter((m) => !bound.has(m[1]));
  const parts = [...new Set(asked.filter((m) => m[2]).map((m) => m[1]))]; // env.EMAIL.send() is no secret
  const invented = [...new Set(asked.map((m) => m[1]))].filter((n) => !parts.includes(n));
  if (parts.length) out.notes.push(`The code uses ${parts.map((n) => `env.${n}`).join(', ')}, and no binding in ${out.configFile} has this name. So it is not there.`);
  for (const n of [...invented, ...(config.secrets?.required ?? [])]) out.secrets[n] = `invented-${n.toLowerCase().replace(/_/g, '-')}`;
  if (invented.length) out.notes.push(`No binding is called ${invented.join(', ')}. I took ${invented.length === 1 ? 'it for a secret' : 'them for secrets'} and invented a value.`);
  // Another company's address, called with fetch(). Somebody has to play it.
  out.calls = [...new Set([...all.matchAll(/\bfetch\(\s*(?:new Request\(\s*)?["'`]https?:\/\/([\w-]+(?:\.[\w-]+)+)/g)].map((m) => m[1]))];
  const { $schema, env, ...rest } = config;
  if (!rest.compatibility_date) (out.notes.push('There is no compatibility_date. On Cloudflare, it decides which version of the rules your code runs by.'), (rest.compatibility_date = '2026-12-01'));
  return rest;
}

/** All Terraform files that can be read, in one text. Each is tried alone first. */
async function rules(root, out) {
  const good = [];
  const asked = new Map();
  for await (const f of walk(root)) {
    if (!f.endsWith('.tf') || f.split('/').length > 3) continue;
    const source = await text(join(root, f));
    if (!/^\s*(resource\s+"cloudflare_|variable\s|locals\s)/m.test(source)) continue;
    try {
      const blocks = hcl(source, f);
      for (const v of wanted(blocks)) asked.set(v.name, v.type);
      good.push([f, source]);
    } catch (e) {
      if (!(e instanceof ConfigError)) throw e;
      out.notes.push(`${f}${e.line ? `, line ${e.line}` : ''} was left out: ${e.message}`);
    }
  }
  if (!good.some(([, s]) => /resource\s+"cloudflare_/.test(s))) return;
  // Values for variables are in *.tfvars, and so are secrets. Those files stay closed.
  const host = hosts(out.config)[0];
  out.variables = {};
  const invented = [];
  for (const [name, type] of asked) {
    const v = /domain|host/.test(name) && host ? host : /zone_name|domain|host/.test(name) ? 'quieto.example' : type === 'list' || type === 'set' ? [] : null;
    if (v === null) continue;
    out.variables[name] = v;
    invented.push(`${name} = ${JSON.stringify(v)}`);
  }
  if (invented.length) out.notes.push(`Terraform variables have no value here, because I do not open .tfvars files. I took ${invented.join(', ')}.`);
  const all = good.map(([f, s]) => (good.length > 1 ? `# ${f}\n${s}` : s)).join('\n');
  try {
    const { unknown } = terraform(all, good.map(([f]) => f).join(', '), out.variables);
    if (unknown.length) out.notes.push(`Terraform: ${[...new Set(unknown)].join(', ')} ${new Set(unknown).size === 1 ? 'is' : 'are'} not in the simulation.`);
    out.files['zone.tf'] = all;
  } catch (e) {
    if (!(e instanceof ConfigError)) throw e;
    out.notes.push(`Terraform was left out: ${e.message} (${e.file})`);
  }
}

const routes = (config) => [config?.routes ?? [], config?.route ?? []].flat();
const hosts = (config) => routes(config).map((r) => (typeof r === 'string' ? r : r.pattern ?? '').replace(/^https?:\/\//, '').split('/')[0].replace(/^\*\.?/, '')).filter(Boolean);
const nameOf = (config, out) => {
  for (const r of routes(config)) if (r.zone_name) return r.zone_name;
  for (const host of hosts(config)) return host.split('.').slice(-2).join('.');
  const names = [...(out.files['zone.tf'] ?? '').matchAll(/^\s*name\s*=\s*"((?:[\w-]+\.)+[a-z]{2,})"/gm)].map((m) => m[1]).sort((a, b) => a.length - b.length);
  return names[0]?.split('.').slice(-2).join('.');
};

/** Modules from Node.js, for Workers that use nodejs_compat. */
export async function nodeParts(files) {
  const all = Object.values(files).join('\n');
  const out = {};
  for (const n of NODE) if (new RegExp(`["'](?:node:)?${n}["']`).test(all)) out[`node:${n}`] = out[n] = await import(`node:${n}`);
  return out;
}
