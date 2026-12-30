// A small code editor: a text field with a colored copy of its text behind it.

import { h } from './dom.js';
import { tokenize } from '../sim/code.js';

const span = (cls, text) => (cls ? h(`span.${cls}`, text) : text);

/** Text → colored pieces. JavaScript through the simulator's own reader, the rest by simple rules. */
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

/** Code that can only be read. */
export const listing = (path, text, { label } = {}) => h('figure.code', label === null ? null : h('figcaption', label ?? path), h('.scroll', { tabindex: '0', role: 'group', 'aria-label': path || 'Code' }, h('pre', h('code', paint(path, text)))));

let count = 0;

/**
 * `files`: { path: text }. `open`: which can be changed. onchange(path, text), onrun().
 */
export function editor({ files, open = Object.keys(files), show = Object.keys(files), onchange, onrun }) {
  let path = show[0];
  let bad = null;
  let hot = null;
  const text = h('textarea', { spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off', wrap: 'off' });
  const behind = h('pre', { 'aria-hidden': 'true' });
  const gutter = h('.gutter', { 'aria-hidden': 'true' });
  const tabs = h('.tabs', { role: 'tablist', 'aria-label': 'Files' });
  const trouble = h('p.trouble', { role: 'alert' });
  const way = h('p.sr', { id: `way-${++count}` }, 'Tab makes a space. To leave the code, press Escape and then Tab.');
  text.setAttribute('aria-describedby', way.id);
  const el = h('.editor', tabs, h('.scroll', gutter, h('.paper', behind, text)), way, trouble);

  const draw = () => {
    const value = files[path];
    const lines = value.split('\n');
    behind.replaceChildren(...paint(path, value), '\n');
    gutter.replaceChildren(...lines.map((_, i) => h('span', { class: bad?.file === path && bad.line === i + 1 ? 'bad' : hot?.path === path && hot.lines.has(i) ? 'hot' : '' }, String(i + 1))));
    text.style.height = behind.style.height = `${lines.length * 1.6 + 1.2}em`;
    text.style.width = behind.style.width = `max(100%, ${Math.max(...lines.map((l) => l.length)) + 4}ch)`;
    trouble.replaceChildren(...(bad ? [h('strong', bad.file && bad.line ? `${bad.file}, line ${bad.line}: ` : ''), bad.message] : []));
    trouble.hidden = !bad;
  };
  const choose = (p) => {
    path = p;
    text.value = files[p];
    text.readOnly = !open.includes(p);
    text.setAttribute('aria-label', `${p}${text.readOnly ? ', can only be read' : ''}`);
    tabs.replaceChildren(...show.map((f) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(f === p), onclick: () => (choose(f), tabs.querySelector('[aria-selected="true"]').focus()) }, f, open.includes(f) ? null : h('small', ' read only'))));
    draw();
  };
  text.addEventListener('input', () => {
    files[path] = text.value;
    bad = null;
    hot = null;
    draw();
    onchange?.(path, text.value);
  });
  let leave = false;
  text.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) (e.preventDefault(), onrun?.());
    else if (e.key === 'Escape') leave = true;
    else if (e.key === 'Tab' && !e.shiftKey && !leave && !text.readOnly) (e.preventDefault(), document.execCommand('insertText', false, '  '), way.className = 'way');
    else if (e.key === 'Enter' && !e.shiftKey && !text.readOnly) {
      // Keep the indentation of the line above.
      const before = text.value.slice(0, text.selectionStart);
      const line = before.slice(before.lastIndexOf('\n') + 1);
      const pad = /^\s*/.exec(line)[0] + (/[{([]\s*$/.test(line) ? '  ' : '');
      if (pad) (e.preventDefault(), document.execCommand('insertText', false, `\n${pad}`));
    } else if (e.key !== 'Shift') leave = false;
  });
  choose(path);
  return {
    el,
    get files() { return files; },
    look: (p) => choose(p),
    /** Put in new text and point at the lines that changed. */
    replace(next, { mark = true } = {}) {
      let first = null;
      for (const p of Object.keys(next)) {
        if (next[p] === files[p]) continue;
        first ??= show.includes(p) ? p : null;
        if (mark && show.includes(p)) {
          const old = new Set(files[p]?.split('\n'));
          hot = { path: p, lines: new Set(next[p].split('\n').flatMap((l, i) => (old.has(l) ? [] : [i]))) };
        }
        files[p] = next[p];
      }
      bad = null;
      choose(first && first !== path ? first : path);
    },
    trouble(m) {
      bad = m;
      if (m?.file && m.file !== path && show.includes(m.file)) choose(m.file);
      else draw();
    },
  };
}
