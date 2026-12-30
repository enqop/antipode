// The colors of code, for the editor and for code that can only be read.

import { tokenize } from '../sim/code.js';

/** @typedef {string | [string, string]} Piece */

/** @returns {Piece} */
const span = (cls, text) => (cls ? [cls, text] : text);

/** Text → colored pieces, each one a text or [class, text]. JavaScript through the simulator's own reader, the rest by simple rules. */
export function paint(path, text) {
  if (/\.(js|ts|mjs)$/.test(path)) {
    try {
      const all = tokenize(text);
      return all.map((t, i) => {
        const cls = { comment: 'c-com', string: 'c-str', regex: 'c-str', number: 'c-num', keyword: 'c-key' }[t.type]
          ?? (t.type === 'name' && all[i + 1]?.text === '(' ? 'c-fun' : '');
        return span(cls, t.text);
      });
    } catch {
      return [text];
    }
  }
  if (path === 'night.txt') return night(text);
  if (path.endsWith('.diff')) return text.split('\n').flatMap((l, i, all) => [span({ '-': 'c-gone', '+': 'c-new' }[l[0]] ?? '', l), i < all.length - 1 ? '\n' : '']);
  const rules = /\.(jsonc?|tf|hcl)$/.test(path)
    ? /(\/\/[^\n]*|#[^\n]*)|("(?:[^"\\\n]|\\.)*")(\s*:)?|\b(true|false|null|resource|variable|provider|data|output)\b|\b(\d[\d_.]*)\b/g
    : /(#[^\n]*|(?<=^|\n)--[^\n]*|(?<=;\s*)--[^\n]*)|("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')()|\b(SELECT|FROM|WHERE|INSERT|INTO|VALUES|CREATE|TABLE|INDEX|ON|UPDATE|SET|DELETE|ORDER|BY|LIMIT|AND|OR|npx|npm|curl)\b|\b(\d[\d_.]*)\b/g;
  if (/\.ya?ml$|npmrc$/.test(path)) return settings(text);
  const out = [];
  let at = 0;
  for (const m of text.matchAll(rules)) {
    out.push(text.slice(at, m.index));
    if (m[1]) out.push(span('c-com', m[1]));
    else if (m[2]) out.push(span(m[3] ? 'c-key' : 'c-str', m[2]), m[3] ?? '');
    else if (m[4]) out.push(span('c-key', m[4]));
    else out.push(span('c-num', m[5]));
    at = m.index + m[0].length;
  }
  out.push(text.slice(at));
  return out;
}

/** Workflow files and .npmrc: a name, then a value, and comments behind a #. */
function settings(text) {
  const out = [];
  let at = 0;
  for (const m of text.matchAll(/((?:^|(?<=\s))#[^\n]*)|('[^'\n]*'|"[^"\n]*")|((?<=^|\n|[\s{-])[\w.-]+(?:\[\])?(?=:(?:\s|$)|=))/g)) {
    out.push(text.slice(at, m.index), span(m[1] ? 'c-com' : m[2] ? 'c-str' : 'c-key', m[0]));
    at = m.index + m[0].length;
  }
  out.push(text.slice(at));
  return out;
}

/** A night: who, what, and when. */
function night(text) {
  const out = [];
  let at = 0;
  for (const m of text.matchAll(/((?:^|\s)#[^\n]*)|((?<=^|\n)(?:(?:at|every|from|between) )?\d[\d.]*\s*(?:ms|s|min|h)\b(?:\s*(?:to|for|and|until)\s*\d[\d.]*\s*(?:ms|s|min|h)\b)?)|((?<=\s)(?:https?:\/)?\/\S*|(?<=[a-z] )\{[^\n]*\}(?= to))|\b(opens?|posts?|puts?|deletes?|patch(?:es)?|needs|sends|stands|goes dark|stops|breaks|comes back|is purged)\b/g)) {
    out.push(text.slice(at, m.index));
    out.push(span(['c-com', 'c-num', 'c-str', 'c-key'][m.slice(1).findIndex((x) => x !== undefined)], m[0]));
    at = m.index + m[0].length;
  }
  out.push(text.slice(at));
  return out;
}

/** The same, line by line. A piece that goes over several lines is cut. */
export function paintLines(path, text) {
  const lines = [[]];
  for (const piece of paint(path, text)) {
    const [cls, all] = typeof piece === 'string' ? ['', piece] : piece;
    all.split('\n').forEach((part, i) => {
      if (i) lines.push([]);
      if (part) lines.at(-1).push(cls ? [cls, part] : part);
    });
  }
  return lines;
}
