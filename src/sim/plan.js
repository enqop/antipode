// What Terraform does: compare a file with the world, say what is different, and
// change the world until it is the same.
//
// It remembers what it has made (its "state") under the names in the file. That is
// why a new name in the file means "destroy the old one, make a new one", unless a
// moved block says otherwise, and why it never touches what others have made.

import { hcl, resolve } from './hcl.js';

/** Changing one of these is not possible. The old thing goes, and a new one comes. */
const FIXED = {
  cloudflare_r2_bucket: ['name', 'location', 'jurisdiction'],
  cloudflare_d1_database: ['name', 'primary_location_hint'],
  cloudflare_zero_trust_tunnel_cloudflared: ['name'],
};

export const resources = (text, file) => {
  const blocks = resolve(hcl(text, file), {}, file);
  const all = new Map();
  for (const b of blocks) if (b.block === 'resource') {
    const { block, labels, line, blocks: inner, ...attributes } = b;
    all.set(labels.join('.'), attributes);
  }
  const moved = blocks.filter((b) => b.block === 'moved').map((b) => [b.from?.ref, b.to?.ref]);
  return { all, moved };
};

/** One attribute, the way it is written in a file. */
export function show(v, pad = '') {
  if (v == null) return 'null';
  if (typeof v !== 'object') return JSON.stringify(v);
  if (v.ref) return v.ref;
  const inner = `${pad}  `;
  if (Array.isArray(v)) return v.length ? `[${v.map((x) => show(x, pad)).join(', ')}]` : '[]';
  return `{\n${Object.entries(v).map(([k, x]) => `${inner}${k} = ${show(x, inner)}`).join('\n')}\n${pad}}`;
}

/** What has to happen so that `known` becomes what the text says. */
export function plan(known, text, file) {
  const { all, moved } = resources(text, file);
  const now = new Map(known);
  const actions = [];
  for (const [from, to] of moved) if (now.has(from) && all.has(to)) {
    now.set(to, now.get(from));
    now.delete(from);
    actions.push({ do: 'move', address: to, from });
  }
  for (const [address, attributes] of now) if (!all.has(address)) actions.push({ do: 'destroy', address, before: attributes });
  for (const [address, after] of all) {
    const before = now.get(address);
    if (!before) {
      actions.push({ do: 'create', address, after });
      continue;
    }
    const changes = [...new Set([...Object.keys(before), ...Object.keys(after)])].filter((k) => JSON.stringify(before[k]) !== JSON.stringify(after[k])).map((k) => [k, before[k], after[k]]);
    if (!changes.length) continue;
    const forced = changes.some(([k]) => FIXED[address.split('.')[0]]?.includes(k));
    actions.push({ do: forced ? 'replace' : 'change', address, before, after, changes, forced: forced ? changes.map(([k]) => k).filter((k) => FIXED[address.split('.')[0]].includes(k)) : undefined });
  }
  const n = (...kinds) => actions.filter((a) => kinds.includes(a.do)).length;
  return { actions, add: n('create', 'replace'), change: n('change'), destroy: n('destroy', 'replace') };
}

const SAYS = { create: 'will be created', change: 'will be updated in-place', destroy: 'will be destroyed', replace: 'must be replaced' };
const SIGN = { create: '+', change: '~', destroy: '-', replace: '-/+' };

/** The plan as Terraform prints it, line by line: [sign, text]. */
export function lines(p) {
  const out = [];
  for (const a of p.actions) {
    const [type, name] = a.address.split('.');
    if (a.do === 'move') {
      out.push(['', `  # ${a.from} has moved to ${a.address}`], ['', '']);
      continue;
    }
    out.push([SIGN[a.do], `  # ${a.address} ${SAYS[a.do]}`]);
    out.push([SIGN[a.do], `${SIGN[a.do].padStart(3)} resource "${type}" "${name}" {`]);
    if (a.changes) for (const [k, before, after] of a.changes) out.push([SIGN[a.do], `      ~ ${k} = ${show(before)} -> ${show(after)}${a.forced?.includes(k) ? ' # forces replacement' : ''}`]);
    else for (const [k, v] of Object.entries(a.after ?? a.before)) for (const l of `${k} = ${show(v)}`.split('\n')) out.push([SIGN[a.do], `      ${SIGN[a.do]} ${l}`]);
    out.push([SIGN[a.do], '    }'], ['', '']);
  }
  out.push(['', p.actions.some((a) => a.do !== 'move') ? `Plan: ${p.add} to add, ${p.change} to change, ${p.destroy} to destroy.` : 'No changes. Your infrastructure matches the configuration.']);
  return out;
}
