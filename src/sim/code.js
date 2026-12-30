// Reading JavaScript just well enough to do three things: color it in the
// editor, count the turns of every loop (that is how the simulation knows how
// much processor time a Worker used, and how it stops one that never ends), and
// connect its imports.

const KEYWORDS = new Set(
  `async await break case catch class const continue debugger default delete do else export extends finally for from
   function get if import in instanceof let new of return set static super switch this throw try typeof var void while
   with yield true false null undefined`.split(/\s+/),
);
const BEFORE_REGEX = new Set('return typeof case in of delete void throw new else do await yield'.split(' '));

/** Split source into { type, text, at } without losing a character. */
export function tokenize(src) {
  const out = [];
  let i = 0;
  let last = null; // the last token that was not a space or a comment
  const push = (type, end) => {
    const t = { type, text: src.slice(i, end), at: i };
    out.push(t);
    if (type !== 'space' && type !== 'comment') last = t;
    i = end;
  };
  const braces = []; // what each open { belongs to: code, or a template string
  while (i < src.length) {
    const c = src[i];
    const rest = src.slice(i, i + 2);
    let m;
    if ((m = /^\s+/.exec(src.slice(i, i + 200)))) push('space', i + m[0].length);
    else if (rest === '//') push('comment', until(src, '\n', i));
    else if (rest === '/*') {
      const e = src.indexOf('*/', i + 2);
      push('comment', e < 0 ? src.length : e + 2);
    } else if (c === '"' || c === "'") push('string', quoted(src, i, c));
    else if (c === '`' || (c === '}' && braces.at(-1) === '`')) {
      if (c === '}') braces.pop();
      const e = template(src, i + 1);
      if (src.startsWith('${', e - 2) && src[e - 1] === '{') braces.push('`');
      push('string', e);
    } else if ((m = /^(0[xXbBoO][\da-fA-F_]+n?|(\d[\d_]*\.?[\d_]*|\.\d[\d_]*)([eE][+-]?\d+)?n?)/.exec(src.slice(i, i + 60)))) {
      push('number', i + m[0].length);
    } else if ((m = /^[#@]?[A-Za-z_$\u00a1-\uffff][\w$\u00a1-\uffff]*/.exec(src.slice(i, i + 200)))) {
      const word = m[0];
      const member = last?.text === '.' || last?.text === '?.';
      push(KEYWORDS.has(word) && !member ? 'keyword' : 'name', i + word.length);
    } else if (c === '/' && regexCanStart(last)) {
      let e = i + 1;
      for (let set = false; e < src.length && src[e] !== '\n'; e++) {
        if (src[e] === '\\') e++;
        else if (src[e] === '[') set = true;
        else if (src[e] === ']') set = false;
        else if (src[e] === '/' && !set) break;
      }
      e++;
      while (/[a-z]/.test(src[e] ?? '')) e++;
      push('string', e);
    } else {
      if (c === '{') braces.push('{');
      else if (c === '}') braces.pop();
      const three = src.slice(i, i + 3);
      push('mark', i + (['===', '!==', '...', '**=', '??=', '&&=', '||='].includes(three) ? 3
        : ['=>', '==', '!=', '<=', '>=', '&&', '||', '??', '?.', '++', '--', '+=', '-=', '*=', '/=', '**'].includes(rest) ? 2 : 1));
    }
  }
  return out;
}

const until = (src, end, from) => {
  const e = src.indexOf(end, from);
  return e < 0 ? src.length : e;
};
function quoted(src, i, q) {
  for (i++; i < src.length && src[i] !== q && src[i] !== '\n'; i++) if (src[i] === '\\') i++;
  return Math.min(src.length, i + 1);
}
function template(src, i) {
  for (; i < src.length; i++) {
    if (src[i] === '\\') i++;
    else if (src[i] === '`') return i + 1;
    else if (src[i] === '$' && src[i + 1] === '{') return i + 2;
  }
  return src.length;
}
function regexCanStart(last) {
  if (!last) return true;
  if (last.type === 'keyword') return BEFORE_REGEX.has(last.text);
  return last.type === 'mark' && last.text !== ')' && last.text !== ']' && last.text !== '}';
}

/** Mistakes a browser would report without saying where. */
export function mistakes(src) {
  const pairs = { ')': '(', ']': '[', '}': '{' };
  const open = [];
  for (const t of tokenize(src)) {
    if (t.type === 'string' && /^[`}]/.test(t.text) && !/(`|\$\{)$/.test(t.text.slice(1))) {
      return { line: lineOf(src, t.at), text: 'This text in `backticks` never ends.' };
    }
    if (t.type === 'string' && /^['"]/.test(t.text) && (t.text.length < 2 || t.text.at(-1) !== t.text[0])) {
      return { line: lineOf(src, t.at), text: `This text starts with ${t.text[0]} and never ends.` };
    }
    if (t.type !== 'mark') continue;
    if ('([{'.includes(t.text)) open.push(t);
    else if (pairs[t.text]) {
      const o = open.pop();
      if (o?.text !== pairs[t.text]) {
        return { line: lineOf(src, t.at), text: o ? `This ${t.text} does not match the ${o.text} on line ${lineOf(src, o.at)}.` : `There is a ${t.text} too many here.` };
      }
    }
  }
  const o = open.pop();
  return o ? { line: lineOf(src, o.at), text: `The ${o.text} on this line is never closed.` } : null;
}

export const lineOf = (src, at) => src.slice(0, at).split('\n').length;

/**
 * The same program, on the same lines, with every loop counting its turns
 * and every import replaced by what `link` returns for it.
 */
export function prepare(src, link) {
  const T = tokenize(src);
  const cuts = []; // [from, to, text]
  const next = (i) => {
    do i++;
    while (T[i] && (T[i].type === 'space' || T[i].type === 'comment'));
    return i;
  };
  const closing = (i) => {
    const [o, c] = { '(': '()', '{': '{}', '[': '[]' }[T[i].text];
    for (let depth = 0; i < T.length; i++) {
      if (T[i].type !== 'mark') continue;
      if (T[i].text === o) depth++;
      else if (T[i].text === c && --depth === 0) return i;
    }
    return -1;
  };

  /** The last piece of the expression that begins at `b`: the body of an arrow without braces. */
  const expression = (b) => {
    let last = b;
    for (let k = b, depth = 0, asked = 0; k < T.length; k = next(k)) {
      const { type, text } = T[k];
      if (type === 'mark') {
        if (depth === 0 && (')]};,'.includes(text) || (text === ':' && !asked))) break;
        if ('([{'.includes(text)) depth++;
        else if (')]}'.includes(text)) depth--;
        else if (depth === 0 && text === '?') asked++;
        else if (depth === 0 && text === ':') asked--;
      } else if (type === 'string' && depth >= 0) {
        // A text in backticks with values in it comes in pieces.
        if (/^\}/.test(text)) depth--;
        if (depth < 0) break;
        if (/\$\{$/.test(text) && /^[`}]/.test(text)) depth++;
      }
      last = k;
      if (depth) continue;
      // A new line ends it, if this could be the end and the next line could be a beginning.
      const after = next(k);
      const breaks = T.slice(k + 1, after).some((x) => x.text.includes('\n'));
      const goes = type === 'mark' && !')]}'.includes(text);
      const joins = T[after] && ((T[after].type === 'mark' && !['{', '++', '--', '!', '~'].includes(T[after].text)) || /^(in|instanceof)$/.test(T[after].text) || (T[after].type === 'string' && T[after].text[0] === '`'));
      if (breaks && !goes && !joins && type !== 'keyword') break;
    }
    return last;
  };

  for (let i = 0; i < T.length; i++) {
    const t = T[i];
    if (t.text === 'eval' && t.type === 'name' && T[i - 1]?.text !== '.' && T[next(i)]?.text === '(') cuts.push([t.at, t.at + 4, '$eval']);
    if (t.text === '=>' && t.type === 'mark') {
      const b = next(i);
      if (T[b]?.text === '{') cuts.push([T[b].at + 1, T[b].at + 1, ' $turn();']);
      else if (T[b]) {
        const e = T[expression(b)];
        cuts.push([T[b].at, T[b].at, '($turn() ? '], [e.at + e.text.length, e.at + e.text.length, ' : 0)']);
      }
      continue;
    }
    if (t.type !== 'keyword') continue;

    if (t.text === 'while' || t.text === 'for') {
      let p = next(i);
      if (T[p]?.text === 'await') p = next(p);
      if (T[p]?.text !== '(') continue;
      const end = closing(p);
      if (end < 0) continue;
      const inside = T[p].at + 1;
      if (t.text === 'while') {
        cuts.push([inside, inside, '$turn() && ('], [T[end].at, T[end].at, ')']);
        continue;
      }
      const semis = [];
      for (let k = p + 1, depth = 0; k < end; k++) {
        if (T[k].type !== 'mark') continue;
        if ('([{'.includes(T[k].text)) depth++;
        else if (')]}'.includes(T[k].text)) depth--;
        else if (T[k].text === ';' && depth === 0) semis.push(k);
      }
      if (semis.length === 2) {
        const from = T[semis[0]].at + 1;
        const to = T[semis[1]].at;
        const empty = !src.slice(from, to).trim();
        cuts.push([from, from, empty ? ' $turn()' : ' $turn() && ('], ...(empty ? [] : [[to, to, ')']]));
      } else {
        const b = next(end);
        if (T[b]) cuts.push(T[b].text === '{' ? [T[b].at + 1, T[b].at + 1, ' $turn();'] : [T[b].at, T[b].at, 'if ($turn()) ']);
      }
    }

    // A function that is called for every element is a loop as well.
    if (t.text === 'function') {
      let p = next(i);
      while (T[p] && T[p].text !== '(' && T[p].text !== '{') p = next(p);
      const body = T[p]?.text === '(' && closing(p) > 0 ? next(closing(p)) : -1;
      if (T[body]?.text === '{') cuts.push([T[body].at + 1, T[body].at + 1, ' $turn();']);
    }

    if (t.text === 'import' || t.text === 'export') {
      if (t.text === 'import' && T[next(i)]?.text === '(') {
        throw new Error('import() inside code does not run in the simulation. Import at the top of the file instead.');
      }
      if (t.text === 'import' && T[next(i)]?.text === '.') continue;
      let k = i;
      // An export is about another file only if it says `from`.
      while (T[k] && T[k].text !== ';' && !(T[k].type === 'string')) {
        if (t.text === 'export' && !/^(export|\*|\{|\}|,|as|from|default)$/.test(T[k].text) && T[k].type !== 'name' && !/space|comment/.test(T[k].type)) break;
        k++;
      }
      if (T[k]?.type !== 'string') continue;
      const before = T.slice(i, k).filter((x) => x.type !== 'space' && x.type !== 'comment');
      if (before.length > 1 && before.at(-1).text !== 'from') continue;
      const name = T[k].text.slice(1, -1);
      const made = link(name);
      if (made.url) cuts.push([T[k].at, T[k].at + T[k].text.length, JSON.stringify(made.url)]);
      else cuts.push([t.at, T[k].at + T[k].text.length, bind(src.slice(t.at + 6, T[k].at), made.object)]);
      i = k;
    }
  }

  // Where several arrows end at the same place, their brackets are all the same, so the order does not matter.
  cuts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  let out = '';
  let at = 0;
  for (const [from, to, text] of cuts) {
    out += src.slice(at, from) + text;
    at = to;
  }
  return out + src.slice(at);
}

/** `{ DurableObject, env as e } from` becomes `const { DurableObject, env: e } = …` */
function bind(clause, object) {
  const c = clause.replace(/\bfrom\s*$/, '').trim();
  const lines = '\n'.repeat(clause.split('\n').length - 1);
  if (!c) return lines;
  const parts = [];
  const names = /\{([\s\S]*)\}/.exec(c);
  const rest = c.replace(/\{[\s\S]*\}/, '').replace(/,/g, ' ').trim();
  const star = /\*\s+as\s+([\w$]+)/.exec(rest);
  if (star) parts.push(`${star[1]} = ${object}`);
  else if (rest) parts.push(`${rest.trim()} = ${object}.default ?? ${object}`);
  if (names) parts.push(`{ ${names[1].replace(/\s+/g, ' ').replace(/\bas\b/g, ':').trim()} } = ${object}`);
  return `const ${parts.join(', ')}${lines}`;
}

// ---------------------------------------------------------------- loading ---

const isNode = typeof process !== 'undefined' && Boolean(process.versions?.node);
const shelf = (globalThis.__antipode ??= []);

function moduleUrl(code) {
  if (isNode) return 'data:text/javascript;base64,' + Buffer.from(code).toString('base64');
  return URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
}

/** A mistake in somebody's Worker, with the line it is on when we know it. */
export class CodeError extends Error {
  constructor(message, file, line) {
    super(message);
    this.name = 'CodeError';
    this.file = file;
    this.line = line;
  }
}

/**
 * Load a Worker's files as a real module with these globals, its own copy of
 * every variable, and nothing shared with other copies.
 */
export async function load(files, main, globals, modules) {
  const id = shelf.push({ ...globals, modules }) - 1;
  const here = `globalThis.__antipode[${id}]`;
  const names = Object.keys(globals).join(', ');
  const urls = new Map();

  const link = (from) => (name) => {
    if (modules[name]) return { object: `${here}.modules[${JSON.stringify(name)}]` };
    const path = resolve(from, name);
    const found = [path, path + '.js', path + '.mjs', path + '/index.js'].find((p) => files[p] != null);
    if (!found) throw new CodeError(`Could not find "${name}". ${/^node:/.test(name) ? 'Real Workers have it, with the compatibility flag nodejs_compat. The simulation does not.' : 'There is no such file here, and packages from npm are not available in the simulation.'}`, from);
    return { url: make(found) };
  };
  const make = (path) => {
    if (!urls.has(path)) {
      urls.set(path, null);
      const src = files[path];
      let code;
      if (/\.m?js$/.test(path)) {
        const wrong = mistakes(src);
        if (wrong) throw new CodeError(wrong.text, path, wrong.line);
        code = `const { ${names} } = ${here}; ${prepare(src, link(path))}\n//# sourceURL=antipode-${id}/${path}`;
      } else {
        code = `export default ${/\.json$/.test(path) ? src : JSON.stringify(src)}`;
      }
      urls.set(path, moduleUrl(code));
    }
    const url = urls.get(path);
    if (!url) throw new CodeError('Two files import each other.', path);
    return url;
  };

  try {
    return await import(/* @vite-ignore */ make(main));
  } catch (e) {
    if (e instanceof CodeError) throw e;
    throw new CodeError(e instanceof SyntaxError ? `This is not valid JavaScript: ${e.message}.${adviceFor(e.message, files[main])}` : e.message, main, whereIn(e, main));
  } finally {
    if (!isNode) for (const u of urls.values()) if (u) URL.revokeObjectURL(u);
  }
}

/** What the browser means, for the mistakes that people make most. */
function adviceFor(message, src = '') {
  if (/reserved word|await is only valid/.test(message) && /\bawait\b/.test(src)) return ' Is there an `await` in a function without `async` before it?';
  if (/Unexpected token ':'|Missing initializer|Unexpected identifier|Unexpected strict mode reserved word/.test(message) && /\b(interface|type)\s+\w+|[\w)\]]\s*:\s*(string|number|boolean|any|Env|Request|Promise|void)\b/.test(src)) return ' This looks like TypeScript. Real Workers accept it. The simulation only reads JavaScript, so take the types out.';
  return '';
}

function resolve(from, name) {
  const parts = from.split('/').slice(0, -1);
  for (const p of name.split('/')) {
    if (p === '..') parts.pop();
    else if (p !== '.') parts.push(p);
  }
  return parts.join('/');
}

/** The line of a Worker's own file where an error happened. */
export function whereIn(e, file) {
  const stack = String(e?.stack ?? '');
  for (const line of stack.split('\n')) {
    const m = /antipode-\d+\/([^\s:)]+):(\d+)(?::\d+)?/.exec(line);
    if (m && (!file || m[1] === file)) return Number(m[2]);
  }
  return undefined;
}
