// A little Markdown, enough for the lessons: paragraphs, lists, **bold**, `code`,
// [links](https://…), [[words with an explanation]] and [^facts] with a source.

import { fact, link, source } from '../../facts/facts.js';
import { glossary } from '../content/glossary.js';

const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export function inline(text) {
  const parts = [];
  const keep = (html) => `\u0001${parts.push(html) - 1}\u0002`;
  let s = text
    .replace(/`([^`]+)`/g, (_, c) => keep(`<code>${esc(c)}</code>`))
    .replace(/\[\^([a-z0-9.]+)\]/g, (_, id) => {
      const f = fact(id);
      return keep(`<a class="source" href="${link(f)}" target="_blank" rel="noopener" title="${esc(f.say)}" aria-label="${esc(source(f).say)}">${source(f).word}</a>`);
    })
    .replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, term, shown) => {
      if (!glossary[term.toLowerCase()]) throw new Error(`There is no explanation for ${term}.`);
      return keep(`<button type="button" class="term" data-term="${esc(term.toLowerCase())}">${esc(shown ?? term)}</button>`);
    })
    .replace(/\[([^\]]+)\]\((https:\/\/[^)\s]+|#[^)\s]+)\)/g, (_, t, u) => keep(`<a href="${esc(u)}"${u[0] === '#' ? '' : ' target="_blank" rel="noopener"'}>${esc(t)}</a>`));
  s = esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/(^|[\s(])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');
  return s.replace(/\u0001(\d+)\u0002/g, (_, i) => parts[i]);
}

/** The same without anything to click, for a text that is a button itself. */
export const flat = (text) => inline(text.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, term, shown) => shown ?? term).replace(/ ?\[\^[a-z0-9.]+\]/g, ''));

export function md(text) {
  return text.trim().split(/\n\s*\n/).map((block) => {
    const lines = block.split('\n').map((l) => l.trim());
    if (lines.every((l) => /^- /.test(l))) return `<ul>${lines.map((l) => `<li>${inline(l.slice(2))}</li>`).join('')}</ul>`;
    if (lines.every((l) => /^\d+\. /.test(l))) return `<ol>${lines.map((l) => `<li>${inline(l.replace(/^\d+\. /, ''))}</li>`).join('')}</ol>`;
    return `<p>${inline(lines.join(' '))}</p>`;
  }).join('');
}
