// HTMLRewriter: change a page while it passes through. The same calls as on Cloudflare,
// for one page at a time and with the simple selectors.

import { Response, textOf } from './http.js';

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const RAW = new Set(['script', 'style', 'textarea', 'title']);
const TOKEN = /<!--([\s\S]*?)-->|<!doctype([^>]*)>|<\/([a-z][\w:-]*)\s*>|<([a-z][\w:-]*)((?:\s+[^\s=>/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>]+))?)*)\s*(\/?)>/gi;
const quiet = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const say = (content, o) => (o?.html ? String(content) : quiet(String(content)));

export class HTMLRewriter {
  #elements = [];
  #document = [];
  on(selector, handlers) {
    this.#elements.push({ fits: selectors(selector), handlers });
    return this;
  }
  onDocument(handlers) {
    this.#document.push(handlers);
    return this;
  }
  transform(response) {
    const out = new Response(null, response);
    out.headers.delete('content-length');
    const { payload } = response;
    if (!payload) return out;
    response.bodyUsed = true;
    out.payload = { size: payload.size, stream: new ReadableStream({
      pull: async (c) => {
        const text = await this.#run(await textOf(payload));
        if (text) c.enqueue(new TextEncoder().encode(text));
        c.close();
      },
    }) };
    return out;
  }

  async #run(html) {
    const stack = [];
    let out = '';
    let at = 0;
    let muted = 0;
    const put = (s) => void (muted || (out += s));
    const interested = (kind) => [
      ...this.#document.map((d) => d[kind]),
      ...this.#elements.filter((e) => stack.some((_, i) => e.fits(stack.slice(0, i + 1)))).map((e) => e.handlers[kind]),
    ].filter(Boolean);

    /** Something small that can be replaced: a piece of text, a comment. */
    const small = async (kind, fields, source) => {
      const list = interested(kind);
      if (!list.length) return put(source);
      const piece = edits(source);
      const face = Object.defineProperties(piece.face, Object.getOwnPropertyDescriptors(fields));
      for (const fn of list) await fn(face);
      put(piece.before + (piece.now ?? fields.source?.() ?? source) + piece.after);
    };
    const words = async (text) => {
      if (!text) return;
      await small('text', { text, lastInTextNode: false }, text);
      if (interested('text').length) await small('text', { text: '', lastInTextNode: true }, '');
    };
    const close = async (el, source) => {
      const end = edits(source);
      end.face.name = el.name;
      for (const fn of el.ends) await fn(end.face);
      put(el.append);
      if (el.mute) muted--;
      if (!el.bare) put(end.before + (end.now ?? source) + end.after);
      put(el.after);
    };

    for (const m of html.matchAll(TOKEN)) {
      if (m.index < at) continue;
      await words(html.slice(at, m.index));
      at = m.index + m[0].length;
      const [source, comment, doctype, ends, begins, attributes, self] = m;
      if (comment !== undefined) {
        let text = comment;
        await small('comments', { get text() { return text; }, set text(v) { text = v; }, source: () => `<!--${text}-->` }, source);
      } else if (doctype !== undefined) {
        for (const d of this.#document) await d.doctype?.({ name: doctype.trim().split(/\s+/)[0] || null, publicId: null, systemId: null });
        put(source);
      } else if (ends) {
        const i = stack.findLastIndex((e) => e.name === ends.toLowerCase());
        if (i < 0) put(source);
        else {
          while (stack.length > i + 1) await close(stack.pop(), '');
          const el = stack[i];
          await close(el, source);
          stack.pop();
        }
      } else {
        const parent = stack.at(-1);
        const el = { name: begins.toLowerCase(), attributes: new Map(), written: new Map(), nth: parent ? (parent.children = (parent.children ?? 0) + 1) : 1, ends: [], append: '', after: '' };
        for (const [as, k, a, b, c] of attributes.matchAll(/([^\s=>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g)) (el.attributes.set(k.toLowerCase(), a ?? b ?? c ?? ''), el.written.set(k.toLowerCase(), as));
        const empty = VOID.has(el.name) || Boolean(self);
        stack.push(el);
        let changed = false;
        let before = '';
        let inside = '';
        let own = null;
        const face = {
          get tagName() { return el.name; },
          set tagName(v) { (el.name = v), (changed = true); },
          get attributes() { return el.attributes[Symbol.iterator](); },
          removed: false,
          namespaceURI: 'http://www.w3.org/1999/xhtml',
          getAttribute: (k) => el.attributes.get(k.toLowerCase()) ?? null,
          hasAttribute: (k) => el.attributes.has(k.toLowerCase()),
          setAttribute: (k, v) => (el.attributes.set(k.toLowerCase(), String(v)), el.written.delete(k.toLowerCase()), (changed = true), face),
          removeAttribute: (k) => (el.attributes.delete(k.toLowerCase()), (changed = true), face),
          before: (c, o) => ((before += say(c, o)), face),
          after: (c, o) => ((el.after = say(c, o) + el.after), face),
          prepend: (c, o) => ((inside = say(c, o) + inside), face),
          append: (c, o) => ((el.append += say(c, o)), face),
          setInnerContent: (c, o) => ((inside = say(c, o)), (el.append = ''), (el.mute = true), face),
          replace: (c, o) => ((own = say(c, o)), (el.mute = el.bare = true), (inside = el.append = ''), (face.removed = true), face),
          remove: () => ((own = ''), (el.mute = el.bare = true), (inside = el.append = ''), (face.removed = true), face),
          removeAndKeepContent: () => ((own = ''), (el.bare = true), (face.removed = true), face),
          onEndTag: (fn) => void el.ends.push(fn),
        };
        for (const e of this.#elements) if (e.handlers.element && e.fits(stack)) await e.handlers.element(face);
        const tag = changed ? `<${el.name}${[...el.attributes].map(([k, v]) => ` ${el.written.get(k) ?? `${k}="${v.replace(/"/g, '&quot;')}"`}`).join('')}${self ? ' /' : ''}>` : source;
        put(before + (own ?? tag) + inside);
        if (empty) (stack.pop(), put(el.after));
        else {
          if (el.mute) muted++;
          if (RAW.has(el.name)) {
            const stop = html.slice(at).search(new RegExp(`</${el.name}\\s*>`, 'i'));
            const text = html.slice(at, stop < 0 ? undefined : at + stop);
            await words(text);
            at += text.length;
          }
        }
      }
    }
    await words(html.slice(at));
    while (stack.length) await close(stack.pop(), '');
    for (const d of this.#document) await d.end?.({ append: (c, o) => (out += say(c, o)) });
    return out;
  }
}

function edits() {
  const e = { before: '', after: '', now: null };
  e.face = {
    removed: false,
    before: (c, o) => ((e.before += say(c, o)), e.face),
    after: (c, o) => ((e.after = say(c, o) + e.after), e.face),
    replace: (c, o) => ((e.now = say(c, o)), (e.face.removed = true), e.face),
    remove: () => ((e.now = ''), (e.face.removed = true), e.face),
  };
  return e;
}

/** `div.note > a[href^="/"]` as a question: does it fit the last one in this chain of elements? */
function selectors(text) {
  const all = text.split(/,(?![^[(]*[\])])/).map((s) => {
    const parts = s.trim().replace(/\s*>\s*/g, ' >').split(/\s+(?![^[(]*[\])])/).filter(Boolean).map((p) => ({ child: p[0] === '>', fits: single(p.replace(/^>/, '')) }));
    const from = (chain, p) => {
      if (p < 0) return true;
      const last = chain.at(-1);
      if (!last || !parts[p].fits(last)) return false;
      if (parts[p].child) return p === 0 ? chain.length === 1 : from(chain.slice(0, -1), p - 1);
      return p === 0 || chain.slice(0, -1).some((_, i) => from(chain.slice(0, i + 1), p - 1));
    };
    return (chain) => from(chain, parts.length - 1);
  });
  return (chain) => chain.length > 0 && all.some((f) => f(chain));
}

function single(text) {
  const tests = [];
  const rest = text.replace(/^\*|^[a-z][\w-]*|\.[\w-]+|#[\w-]+|\[([\w-]+)(?:([~|^$*]?=)["']?([^"'\]]*)["']?(?:\s+[is])?)?\]|:not\(([^)]*)\)|:first-child|:nth-child\((\d+)\)/gi, (m, name, op, value, not, nth) => {
    if (m === '*') tests.push(() => true);
    else if (m[0] === '.') tests.push((e) => (e.attributes.get('class') ?? '').split(/\s+/).includes(m.slice(1)));
    else if (m[0] === '#') tests.push((e) => e.attributes.get('id') === m.slice(1));
    else if (m[0] === '[') tests.push((e) => {
      const v = e.attributes.get(name.toLowerCase());
      if (v === undefined) return false;
      return { undefined: () => true, '=': () => v === value, '^=': () => v.startsWith(value), '$=': () => v.endsWith(value), '*=': () => v.includes(value), '~=': () => v.split(/\s+/).includes(value), '|=': () => v === value || v.startsWith(`${value}-`) }[op]();
    });
    else if (not) {
      const no = single(not);
      tests.push((e) => !no(e));
    } else if (m[0] === ':') tests.push((e) => e.nth === Number(nth ?? 1));
    else tests.push((e) => e.name === m.toLowerCase());
    return '';
  });
  if (rest || !tests.length) throw new TypeError(`Parser error: The selector is unsupported in the simulation: ${text}`);
  return (e) => tests.every((t) => t(e));
}
