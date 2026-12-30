// The older format of Wrangler's settings. New projects use wrangler.jsonc, but
// many old ones are around. This reads the part of TOML that appears in them.

import { ConfigError } from '../sim/config.js';

export function toml(text, file = 'wrangler.toml') {
  const root = {};
  let table = root;
  let at = 0;
  const wrong = (say) => {
    throw new ConfigError(say, file, text.slice(0, at).split('\n').length);
  };
  const space = (lines) => {
    for (;;) {
      const m = (lines ? /^(?:\s+|#[^\n]*)/ : /^(?:[ \t]+|#[^\n]*)/).exec(text.slice(at));
      if (!m) return;
      at += m[0].length;
    }
  };
  const match = (re) => {
    const m = re.exec(text.slice(at));
    if (m) at += m[0].length;
    return m;
  };
  const string = () => {
    let m;
    if ((m = match(/^"""\n?([\s\S]*?)"""/)) || (m = match(/^'''\n?([\s\S]*?)'''/))) return m[1];
    if ((m = match(/^"((?:[^"\\\n]|\\.)*)"/))) return JSON.parse(`"${m[1]}"`);
    if ((m = match(/^'([^'\n]*)'/))) return m[1];
    return null;
  };
  const key = () => {
    const parts = [];
    do {
      space();
      parts.push(string() ?? match(/^[\w-]+/)?.[0] ?? wrong('A name should be here.'));
      space();
    } while (match(/^\./));
    return parts;
  };
  const value = () => {
    space();
    const s = string();
    if (s !== null) return s;
    let m;
    if (match(/^\[/)) {
      const list = [];
      for (;;) {
        space(true);
        if (match(/^\]/)) return list;
        if (at >= text.length) wrong('A [ is never closed.');
        list.push(value());
        space(true);
        match(/^,/);
      }
    }
    if (match(/^\{/)) {
      const out = {};
      for (;;) {
        space(true);
        if (match(/^\}/)) return out;
        if (at >= text.length) wrong('A { is never closed.');
        pair(out);
        space(true);
        match(/^,/);
      }
    }
    if ((m = match(/^(true|false)\b/))) return m[1] === 'true';
    if ((m = match(/^\d{4}-\d\d-\d\d(?:[T ][\d:.]+(?:Z|[+-]\d\d:\d\d)?)?/))) return m[0];
    if ((m = match(/^[+-]?\d[\d_]*(?:\.\d+)?(?:[eE][+-]?\d+)?/))) return Number(m[0].replace(/_/g, ''));
    return wrong('I cannot read this value.');
  };
  const into = (from, path) => {
    let o = from;
    for (const p of path) {
      o = o[p] ??= {};
      if (Array.isArray(o)) o = o.at(-1);
    }
    return o;
  };
  const pair = (where) => {
    const path = key();
    if (!match(/^=/)) wrong(`After ${path.join('.')} there should be an equals sign.`);
    into(where, path.slice(0, -1))[path.at(-1)] = value();
  };

  for (;;) {
    space(true);
    if (at >= text.length) return root;
    let m;
    if (match(/^\[\[/)) {
      const path = key();
      if (!match(/^\]\]/)) wrong('Two closing brackets are missing.');
      const o = into(root, path.slice(0, -1));
      (o[path.at(-1)] ??= []).push((table = {}));
    } else if ((m = match(/^\[/))) {
      const path = key();
      if (!match(/^\]/)) wrong('A closing bracket is missing.');
      table = into(root, path);
    } else pair(table);
    space();
    if (at < text.length && text[at] !== '\n' && text[at] !== '\r') wrong('There is something after the end of this line.');
  }
}
