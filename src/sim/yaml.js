// The part of YAML that people write in workflow files: maps, lists, texts, flow
// style in one line, comments, and "|" for texts of several lines. What it does not
// understand is a mistake with a line number, and never a guess.

import { ConfigError } from './config.js';

/** Read a YAML text. `file` is only for messages. */
export function yaml(text, file = 'file.yml') {
  const lines = text.split('\n').map((raw, i) => ({ n: i + 1, raw, text: bare(raw) })).filter((l) => l.text.trim() || l.raw.trim() === '');
  const all = lines.map((l) => ({ ...l, depth: /^ */.exec(l.text)[0].length, text: l.text.trim() }));
  for (const l of all) if (/^\s*\t/.test(l.raw)) throw new ConfigError('YAML does not allow tabs at the beginning of a line. Use spaces.', file, l.n);
  let at = 0;
  const skip = () => {
    while (at < all.length && !all[at].text) at++;
    return all[at];
  };
  const fail = (message, l) => {
    throw new ConfigError(message, file, l.n);
  };

  /** Everything that is indented like the first line here. */
  function block(depth) {
    const first = skip();
    if (!first || first.depth < depth) return null;
    return first.text.startsWith('- ') || first.text === '-' ? list(first.depth) : map(first.depth);
  }
  function list(depth) {
    const out = [];
    for (let l = skip(); l && l.depth === depth && /^-( |$)/.test(l.text); l = skip()) {
      const rest = l.text.slice(1).trim();
      if (!rest) {
        at++;
        out.push(block(depth + 1));
      } else if (/^[\w.$-]+:( |$)/.test(rest)) {
        // "- run: npm test": the item is a map, and it begins behind the dash.
        const inner = depth + l.text.length - rest.length;
        all[at] = { ...l, depth: inner, text: rest };
        out.push(map(inner));
      } else {
        at++;
        out.push(value(rest, l));
      }
    }
    return out;
  }
  function map(depth) {
    const out = {};
    for (let l = skip(); l && l.depth >= depth; l = skip()) {
      if (l.depth > depth) fail('This line is indented further than the one it belongs to.', l);
      const m = /^("[^"]*"|'[^']*'|[^\s:'"][^:]*):(?:\s+(.*))?$/.exec(l.text);
      if (!m) fail(l.text.startsWith('- ') ? 'A list begins here, but a name was expected.' : 'A line needs a name, a colon and a space: `name: value`.', l);
      const key = m[1].replace(/^['"]|['"]$/g, '');
      if (key in out) fail(`“${key}” is here twice.`, l);
      at++;
      if (m[2] === '|' || m[2] === '>') {
        const part = [];
        let inner = null;
        for (; at < all.length && (!all[at].text || all[at].depth > depth); at++) (inner ??= all[at].text ? all[at].depth : null), part.push(all[at].raw.slice(inner ?? 0));
        out[key] = `${part.join(m[2] === '|' ? '\n' : ' ').trim()}\n`;
      } else if (m[2]) out[key] = value(m[2], l);
      else {
        const next = skip();
        // A list may stand directly below its name, without more spaces.
        out[key] = next && (next.depth > depth || (next.depth === depth && /^-( |$)/.test(next.text))) ? block(next.depth) : null;
      }
    }
    return out;
  }
  function value(text, l) {
    let i = 0;
    const space = () => {
      while (text[i] === ' ') i++;
    };
    const one = (ends) => {
      space();
      const c = text[i];
      if (c === '{' || c === '[') {
        const end = c === '{' ? '}' : ']';
        const out = c === '{' ? {} : [];
        i++;
        for (space(); text[i] !== end; space()) {
          if (i >= text.length) fail(`The “${c}” has no “${end}”.`, l);
          if (c === '[') out.push(one(',]'));
          else {
            const k = one(':');
            if (text[i] !== ':') fail('A pair in { } needs a colon.', l);
            i++;
            out[k] = one(',}');
          }
          space();
          if (text[i] === ',') i++;
        }
        i++;
        return out;
      }
      if (c === '"' || c === "'") {
        const end = text.indexOf(c, i + 1);
        if (end < 0) fail('A text begins here and does not end.', l);
        const s = text.slice(i + 1, end);
        i = end + 1;
        return s;
      }
      const from = i;
      while (i < text.length && !(ends.includes(text[i]) && !text.slice(from, i).includes('${{'))) i++;
      return plain(text.slice(from, i).trim());
    };
    const out = /^[{["']/.test(text) ? one('') : plain(text);
    return out;
  }
  const out = block(0);
  const left = skip();
  if (left) fail('This line does not fit to the lines above it.', left);
  return out;
}

const plain = (s) => (s === 'true' ? true : s === 'false' ? false : s === '' || s === 'null' || s === '~' ? null : /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : s);

/** A line without its comment. A # inside of quotes is not a comment. */
function bare(line) {
  let quote = null;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quote) quote = c === quote ? null : quote;
    else if (c === '"' || c === "'") quote = /[\s:[{,-]/.test(line[i - 1] ?? ' ') ? c : null;
    else if (c === '#' && (i === 0 || /\s/.test(line[i - 1]))) return line.slice(0, i).trimEnd();
  }
  return line.trimEnd();
}
