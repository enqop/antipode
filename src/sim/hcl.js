// Terraform's language: first the file as it is written, then what it means.
// Variables, locals, for, for_each, count and the usual functions are worked out.
// What only a real account knows, such as the number of a zone, stays a reference.

import { lineOf } from './code.js';

export class ConfigError extends Error {
  constructor(message, file, line) {
    super(message);
    this.name = 'ConfigError';
    this.file = file;
    this.line = line;
  }
}

const BINDS = { '||': 1, '&&': 2, '==': 3, '!=': 3, '<': 4, '>': 4, '<=': 4, '>=': 4, '+': 5, '-': 5, '*': 6, '/': 6, '%': 6 };

/**
 * Blocks, attributes, lists, objects and texts. Everything that has to be worked out
 * comes as an object: { ref }, { call, args }, { op, of }, { when, then, or } or { each }.
 */
export function hcl(text, file = 'zone.tf') {
  let at = 0;
  let open = 0; // inside of ( ), a line break means nothing
  const wrong = (say, where = at) => {
    throw new ConfigError(say, file, lineOf(text, where));
  };
  const space = (lines = true) => {
    for (;;) {
      const m = (lines ? /^(\s+|#[^\n]*|\/\/[^\n]*|\/\*[\s\S]*?\*\/)/ : /^([ \t]+|\/\*[\s\S]*?\*\/)/).exec(text.slice(at, at + 4000));
      if (!m) return;
      at += m[0].length;
    }
  };
  const sees = (s) => text.startsWith(s, at);
  const take = (s) => sees(s) && ((at += s.length), true);
  const word = () => {
    const m = /^[A-Za-z_][\w-]*/.exec(text.slice(at, at + 200));
    if (!m) return null;
    at += m[0].length;
    return m[0];
  };
  const string = () => {
    const from = at++;
    let out = '';
    while (text[at] !== '"') {
      if (at >= text.length || text[at] === '\n') wrong('This text never ends.', from);
      if (text[at] === '\\') {
        out += { n: '\n', t: '\t' }[text[at + 1]] ?? text[at + 1];
        at += 2;
      } else if (sees('${') && text[at - 1] !== '$') {
        // Inside of ${ … } there can be texts again, with their own quotes.
        const start = at;
        at += 2;
        for (let deep = 1; deep; at++) {
          if (at >= text.length || text[at] === '\n') wrong('This text never ends.', from);
          if (text[at] === '"') (string(), at--);
          else if (text[at] === '{') deep++;
          else if (text[at] === '}') deep--;
        }
        out += text.slice(start, at);
      } else out += text[at++];
    }
    at++;
    return out;
  };

  /** for x in list : …, and for k, v in map : … */
  const loop = (end) => {
    const names = [word()];
    space();
    if (take(',')) (space(), names.push(word()), space());
    if (word() !== 'in') wrong('After for x there should be in.');
    const list = value();
    space();
    if (!take(':')) wrong('There should be a colon after the list.');
    let key;
    let give = value();
    space();
    if (take('=>')) ((key = give), (give = value()), space());
    take('...');
    space();
    let when;
    if (/^if\b/.test(text.slice(at, at + 3))) ((at += 2), (when = value()), space());
    if (!take(end)) wrong(`This for is never closed with ${end}.`);
    return { each: list, names, key, give, when };
  };
  const forNext = () => /^for\s/.test(text.slice(at, at + 4));

  const one = () => {
    space();
    const c = text[at];
    if (c === '"') return string();
    if (c === '(') {
      at++;
      open++;
      const v = value();
      space();
      open--;
      if (!take(')')) wrong('A ( is never closed.');
      return v;
    }
    if (c === '!' && text[at + 1] !== '=') return at++, { op: 'not', of: [one()] };
    if (c === '[') {
      at++;
      space();
      if (forNext()) return (at += 3), space(), loop(']');
      const out = [];
      for (;;) {
        space();
        if (text[at] === ']') return at++, out;
        if (at >= text.length) wrong('A [ is never closed.');
        out.push(value());
        space();
        if (text[at] === ',') at++;
        else if (text[at] !== ']') wrong('Items of a list need a comma between them.');
      }
    }
    if (c === '{') {
      at++;
      space();
      if (forNext()) return (at += 3), space(), loop('}');
      const out = {};
      for (;;) {
        space();
        if (text[at] === '}') return at++, out;
        if (at >= text.length) wrong('A { is never closed.');
        let key;
        if (text[at] === '(') {
          const from = at;
          one();
          key = `\${${text.slice(from + 1, at - 1)}}`;
        } else key = text[at] === '"' ? string() : word();
        if (!key) wrong(`${text[at]} does not belong here.`);
        space(false);
        if (text[at] !== '=' && text[at] !== ':') wrong(`After ${key} there should be an equals sign.`);
        at++;
        out[key] = value();
        space();
        if (text[at] === ',') at++;
      }
    }
    const m = /^<<-?(\w+)\n([\s\S]*?)\n\s*\1\b/.exec(text.slice(at));
    if (m) return (at += m[0].length), m[2];
    const n = /^-?\d+(\.\d+)?/.exec(text.slice(at, at + 40));
    if (n) return (at += n[0].length), Number(n[0]);
    if (c === '-') return at++, { op: '-', of: [0, one()] };
    const ref = /^[A-Za-z_][\w-]*(?:\.[\w*-]+|\[[^\]\n]*\])*/.exec(text.slice(at, at + 600));
    if (ref) {
      at += ref[0].length;
      if (text[at] === '(') {
        at++;
        const args = [];
        for (;;) {
          space();
          if (text[at] === ')') break;
          if (at >= text.length) wrong(`The ( after ${ref[0]} is never closed.`);
          args.push(value());
          space();
          if (text[at] === ',') at++;
          take('...');
        }
        at++;
        return { call: ref[0], args };
      }
      return ref[0] === 'true' ? true : ref[0] === 'false' ? false : ref[0] === 'null' ? null : { ref: ref[0] };
    }
    return wrong(`Expected a value, but found ${text[at] ?? 'the end'}.`);
  };
  const chain = (least) => {
    let left = one();
    for (;;) {
      space(open > 0);
      const op = /^(\|\||&&|==|!=|<=|>=|[<>+*/%-])/.exec(text.slice(at, at + 2))?.[0];
      if (!op || BINDS[op] < least || sees('//') || sees('/*')) return left;
      at += op.length;
      left = { op, of: [left, chain(BINDS[op] + 1)] };
    }
  };
  function value() {
    const v = chain(1);
    space(open > 0);
    if (text[at] !== '?') return v;
    at++;
    const then = value();
    space();
    if (!take(':')) wrong('After condition ? this there should be : that.');
    return { when: v, then, or: value() };
  }

  const body = (end) => {
    const out = { blocks: [] };
    for (;;) {
      space();
      if (at >= text.length) return end ? wrong('A { is never closed.') : out;
      if (end && text[at] === '}') return at++, out;
      const from = at;
      const name = word();
      if (!name) wrong(`${text[at]} does not belong here.`);
      space(false);
      if (text[at] === '=') {
        at++;
        out[name] = value();
        space(false);
        if (at < text.length && !/[\n\r#}/]/.test(text[at])) wrong(`${text.slice(at, at + 20).split('\n')[0]} does not belong here.`);
        continue;
      }
      const labels = [];
      while (text[at] === '"') (labels.push(string()), space(false));
      if (text[at] !== '{') wrong(`After ${name} there should be = or {.`);
      at++;
      out.blocks.push({ block: name, labels, line: lineOf(text, from), ...body(true) });
    }
  };
  return body(false).blocks;
}

// --------------------------------------------------------- what it all means ---

/** Not known here. Whoever sees this keeps the text as it is written. */
const UNKNOWN = Symbol('unknown');
const open = (v) => v === UNKNOWN || (v && typeof v === 'object' && (v.ref || v.call || v.op || v.each !== undefined || 'when' in v));
const flat = (v) => (Array.isArray(v) ? v : v && typeof v === 'object' ? Object.values(v) : [v]);

const MATH = {
  '||': (a, b) => a || b, '&&': (a, b) => a && b, '==': (a, b) => JSON.stringify(a) === JSON.stringify(b), '!=': (a, b) => JSON.stringify(a) !== JSON.stringify(b),
  '<': (a, b) => a < b, '>': (a, b) => a > b, '<=': (a, b) => a <= b, '>=': (a, b) => a >= b,
  '+': (a, b) => Number(a) + Number(b), '-': (a, b) => a - b, '*': (a, b) => a * b, '/': (a, b) => a / b, '%': (a, b) => a % b, not: (a) => !a,
};
const FUNCTIONS = {
  jsonencode: (v) => JSON.stringify(v), jsondecode: (s) => JSON.parse(s),
  lower: (s) => s.toLowerCase(), upper: (s) => s.toUpperCase(), trimspace: (s) => s.trim(),
  trimprefix: (s, p) => (s.startsWith(p) ? s.slice(p.length) : s), trimsuffix: (s, p) => (s.endsWith(p) ? s.slice(0, -p.length) : s),
  startswith: (s, p) => s.startsWith(p), endswith: (s, p) => s.endsWith(p), replace: (s, a, b) => (/^\/.*\/$/.test(a) ? s.replace(new RegExp(a.slice(1, -1), 'g'), b) : s.split(a).join(b)),
  split: (by, s) => s.split(by), join: (by, ...l) => l.flat().join(by), format: (s, ...a) => s.replace(/%[sdvq]/g, (m) => (m === '%q' ? JSON.stringify(a.shift()) : a.shift())),
  concat: (...l) => l.flat(), flatten: (l) => l.flat(Infinity), distinct: (l) => [...new Set(l)], compact: (l) => l.filter(Boolean), sort: (l) => [...l].sort(),
  toset: (l) => [...new Set(l)], tolist: (l) => [...l], tomap: (m) => m, tostring: String, tonumber: Number, tobool: (v) => v === true || v === 'true',
  length: (v) => (typeof v === 'string' ? v.length : flat(v).length), contains: (l, v) => l.includes(v), element: (l, i) => l[i % l.length], slice: (l, a, b) => l.slice(a, b),
  keys: (m) => Object.keys(m), values: (m) => Object.values(m), merge: (...m) => Object.assign({}, ...m), lookup: (m, k, d) => m[k] ?? d, zipmap: (k, v) => Object.fromEntries(k.map((x, i) => [x, v[i]])),
  min: Math.min, max: Math.max, ceil: Math.ceil, floor: Math.floor, coalesce: (...a) => a.find((v) => v != null && v !== ''), sensitive: (v) => v, nonsensitive: (v) => v,
};

/** The names of all variables without a value of their own. */
export const wanted = (blocks) => blocks.filter((b) => b.block === 'variable' && b.default === undefined).map((b) => ({ name: b.labels[0], type: b.type?.ref ?? b.type?.call ?? 'string' }));

/**
 * Work out what can be known: variables (from `given`, or their defaults), locals,
 * and everything that is made of them. One resource with for_each becomes many.
 */
export function resolve(blocks, given = {}, file = 'zone.tf') {
  const vars = new Map(blocks.filter((b) => b.block === 'variable').map((b) => [b.labels[0], given[b.labels[0]] ?? b.default]));
  const locals = new Map(blocks.filter((b) => b.block === 'locals').flatMap(({ block, labels, line, blocks: _, ...rest }) => Object.entries(rest)));
  const busy = new Set();

  const path = (ref, here) => {
    // cloudflare_x.y[each.key].id: the part in brackets can be known, even if the rest is not.
    const written = ref.replace(/\[([^\]"]*[A-Za-z][^\]"]*)\]/g, (all, inner) => {
      const v = work({ ref: inner }, here);
      return open(v) ? all : `[${JSON.stringify(v)}]`;
    });
    const parts = [...written.matchAll(/(?:^|\.)([\w*-]+)|\[("[^"]*"|\d+|\*)\]/g)].map((m) => m[1] ?? (m[2][0] === '"' ? JSON.parse(m[2]) : m[2]));
    let v = UNKNOWN;
    if (parts[0] in here) v = here[parts.shift()];
    else if (parts[0] === 'var' && vars.has(parts[1])) v = work(vars.get(parts.splice(0, 2)[1]) ?? UNKNOWN, {});
    else if (parts[0] === 'local' && locals.has(parts[1])) {
      const name = parts.splice(0, 2)[1];
      if (busy.has(name)) throw new ConfigError(`local.${name} needs itself.`, file, 1);
      busy.add(name);
      v = work(locals.get(name), {});
      busy.delete(name);
    }
    while (parts.length && !open(v)) {
      const p = parts.shift();
      v = p === '*' ? flat(v).map((x) => parts.reduce((y, k) => y?.[k], x)) : v?.[p] ?? UNKNOWN;
      if (p === '*') break;
    }
    return v === UNKNOWN || v === undefined ? { ref: written } : v;
  };

  function words(s, here) {
    if (!s.includes('${')) return s;
    const pieces = [];
    let rest = s;
    for (let from; (from = rest.search(/\$?\$\{/)) >= 0; ) {
      const plain = rest.startsWith('$$', from);
      let to = from + (plain ? 3 : 2);
      for (let deep = 1; deep && to < rest.length; to++) deep += rest[to] === '{' ? 1 : rest[to] === '}' ? -1 : 0;
      pieces.push(rest.slice(0, from));
      const inner = rest.slice(from, to);
      if (plain) pieces.push(inner.slice(1));
      else {
        const v = work(inside(inner.slice(2, -1)), here);
        if (from === 0 && to === rest.length && !pieces[0] && pieces.length === 1 && !open(v)) return v;
        pieces.push(open(v) ? (v.ref ? `\${${v.ref}}` : inner) : typeof v === 'object' ? JSON.stringify(v) : String(v));
      }
      rest = rest.slice(to);
    }
    return pieces.join('') + rest;
  }
  const inside = (source) => hcl(`b {\nx = ${source}\n}`, file)[0].x;

  function work(v, here) {
    if (typeof v === 'string') return words(v, here);
    if (v === UNKNOWN || v === null || typeof v !== 'object') return v;
    if (Array.isArray(v)) return v.map((x) => work(x, here));
    if (v.ref) return path(v.ref, here);
    if (v.call) {
      if (v.call === 'try') return v.args.map((a) => work(a, here)).find((a) => !open(a)) ?? v;
      const args = v.args.map((a) => work(a, here));
      if (v.call !== 'jsonencode' && args.some(open)) return { ...v, args };
      try {
        return FUNCTIONS[v.call]?.(...args) ?? { ...v, args };
      } catch {
        return { ...v, args };
      }
    }
    if (v.op) {
      const of = v.of.map((a) => work(a, here));
      return of.some(open) ? { ...v, of } : MATH[v.op](...of);
    }
    if (v.each !== undefined && v.names) {
      const list = work(v.each, here);
      if (open(list)) return v;
      const rows = Object.entries(list ?? []).map(([k, x]) => ({ ...here, ...(v.names.length > 1 ? { [v.names[0]]: Array.isArray(list) ? Number(k) : k, [v.names[1]]: x } : { [v.names[0]]: x }) }));
      const good = rows.filter((r) => v.when === undefined || work(v.when, r) === true);
      return v.key === undefined ? good.map((r) => work(v.give, r)) : Object.fromEntries(good.map((r) => [work(v.key, r), work(v.give, r)]));
    }
    if ('when' in v && 'then' in v) {
      const yes = work(v.when, here);
      return open(yes) ? v : work(yes ? v.then : v.or, here);
    }
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [words(k, here), work(x, here)]));
  }

  return blocks.flatMap((b) => {
    if (b.block !== 'resource' && b.block !== 'data') return [b];
    const { block, labels, line, blocks: inner, for_each, count, ...rest } = b;
    const make = (here, key) => ({ block, labels: key === undefined ? labels : [labels[0], `${labels[1]}[${JSON.stringify(key)}]`], line, blocks: inner, ...work(rest, here) });
    const many = work(for_each, {});
    if (for_each !== undefined && !open(many)) return Object.entries(many).map(([k, v]) => (Array.isArray(many) ? make({ each: { key: v, value: v } }, v) : make({ each: { key: k, value: v } }, k)));
    const n = work(count, {});
    if (typeof n === 'number' || typeof n === 'boolean') return Array.from({ length: Number(n) }, (_, i) => make({ count: { index: i } }, i));
    return [make({})];
  });
}
