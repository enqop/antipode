// A small browser. It opens a page, reads the parts that matter here (text,
// pictures, scripts, one form), and obeys the Content-Security-Policy, the list with
// which a page says: this may come from there, and nothing from anywhere else.

import { load, CodeError } from './code.js';

const FETCHES = new Set(['script-src', 'style-src', 'img-src', 'connect-src', 'font-src', 'media-src', 'frame-src', 'object-src']);

/** The header as an object: which kind of thing may come from where. */
export function policy(header) {
  if (!header) return null;
  const out = {};
  for (const part of header.split(';')) {
    const [name, ...sources] = part.trim().split(/\s+/);
    if (name && !(name.toLowerCase() in out)) out[name.toLowerCase()] = sources;
  }
  return out;
}

/** May this page use something of this kind from this address? */
export function allowed(csp, kind, url, page) {
  const list = csp?.[kind] ?? (FETCHES.has(kind) ? csp?.['default-src'] : null);
  if (!list) return true;
  if (url === 'inline') return list.includes("'unsafe-inline'");
  const to = new URL(url, page);
  return list.some((s) => {
    if (s === '*') return /^https?:$/.test(to.protocol);
    if (s === "'self'") return to.origin === new URL(page).origin;
    if (/^[a-z]+:$/.test(s)) return to.protocol === s;
    const m = /^(?:(https?):\/\/)?(\*\.)?([\w.-]+)(\/\S*)?$/.exec(s);
    if (!m) return false;
    const [, scheme, star, host, path] = m;
    if (scheme && `${scheme}:` !== to.protocol) return false;
    if (star ? !to.hostname.endsWith(`.${host}`) : to.hostname !== host) return false;
    return !path || to.pathname.startsWith(path);
  });
}

const signs = (text) => text.replace(/&#(\d+);/g, (_, n) => String.fromCharCode(n));
const plain = (html) => signs(html.replace(/<[^>]+>/g, '')).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const attribute = (tag, name) => {
  const m = new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i').exec(tag);
  return m ? signs(m[2] ?? m[3] ?? m[4]).replace(/&amp;/g, '&') : null;
};

/** Open a page with everything that it brings along. */
export async function open(visitor, path, init) {
  const { planet } = visitor;
  const main = await visitor.fetch(path, init);
  const url = `https://${main.trace.host}${main.trace.path}`;
  const csp = policy(main.headers.get?.('content-security-policy'));
  const html = main.text;
  const seen = { at: planet.now, who: visitor.name, url, status: main.status, blocks: [], said: [], sent: [] };
  (planet.screens ??= []).push(seen);
  const block = (kind, what) => void seen.said.push({ kind, what: what === 'inline' ? 'a script inside the page' : what });
  /** What the page itself asks for. The browser says no before anything leaves the computer. */
  const get = async (kind, src, options) => {
    if (!allowed(csp, kind, src, url)) return block(kind, new URL(src, url).href), null;
    return visitor.fetch(new URL(src, url).href, options);
  };

  // The parts of the page, in their order.
  const later = [];
  const fields = {};
  const listeners = [];
  const scripts = [];
  for (const [tag, name, attrs = '', inner = ''] of html.matchAll(/<(h[1-4]|p|li|button|title|pre)\b([^>]*)>([\s\S]*?)<\/\1>|<img\b[^>]*>|<script\b[^>]*>[\s\S]*?<\/script>|<input\b[^>]*>/gi)) {
    if (/^<img/i.test(tag)) seen.blocks.push(picture(tag));
    else if (/^<script/i.test(tag)) scripts.push({ src: attribute(tag, 'src'), text: tag.replace(/^<script\b[^>]*>|<\/script>$/gi, ''), tag });
    else if (/^<input/i.test(tag)) {
      const field = attribute(tag, 'name');
      fields[field] = attribute(tag, 'value') ?? '';
      if (attribute(tag, 'type') !== 'hidden') seen.blocks.push({ kind: 'field', name: field, label: attribute(tag, 'placeholder') ?? field });
    } else {
      // A picture may stand in the middle of a text.
      for (const part of inner.split(/(<img\b[^>]*>)/i)) {
        if (/^<img/i.test(part)) seen.blocks.push(picture(part));
        else if (plain(part)) seen.blocks.push({ kind: name.toLowerCase(), text: plain(part), role: attribute(attrs, 'class') });
      }
    }
  }
  function picture(tag) {
    const src = new URL(attribute(tag, 'src') ?? '', url).href;
    const p = { kind: 'picture', src, host: new URL(src).hostname, alt: attribute(tag, 'alt') ?? '', foreign: new URL(src).hostname !== new URL(url).hostname };
    later.push(get('img-src', src).then((r) => (p.loaded = r ? r.ok : false, p.blocked = !r)));
    return p;
  }

  // Scripts run with everything that the page can do. The browser does not ask who wrote them.
  const form = { addEventListener: (type, fn) => type === 'submit' && listeners.push(fn), elements: fields };
  const send = (to, options = {}) => get('connect-src', to, { ...options, body: options.body instanceof Form ? new URLSearchParams([...options.body]).toString() : options.body }).then((r) => {
    if (!r) throw new TypeError('Failed to fetch');
    const host = new URL(to, url).hostname;
    if (host !== new URL(url).hostname) seen.sent.push({ at: r.trace.start, to: host });
    return { ok: r.ok, status: r.status, text: async () => r.text, json: async () => r.json() };
  });
  class Form {
    #list;
    constructor(f) {
      this.#list = Object.entries(f?.elements ?? {});
    }
    get(k) {
      return this.#list.find(([n]) => n === k)?.[1] ?? null;
    }
    append(k, v) {
      this.#list.push([k, String(v)]);
    }
    [Symbol.iterator]() {
      return this.#list[Symbol.iterator]();
    }
  }
  const world = {
    $turn: planet.turn, document: { querySelector: (q) => (/form/.test(q) && /<form\b/i.test(html) ? form : null), cookie: '', body: { append: (...t) => void seen.blocks.push(...t.map((text) => ({ kind: 'bubble', text: String(text) }))) } }, location: new URL(url), FormData: Form, fetch: send,
    navigator: { sendBeacon: (to, body) => (send(to, { method: 'POST', body }).catch(() => {}), true) }, console: { log() {}, warn() {}, error() {} },
  };
  await Promise.all(later);
  for (const [i, s] of scripts.entries()) {
    let text = s.text;
    if (s.src) {
      const r = await get('script-src', s.src);
      if (!r?.ok) continue;
      text = r.text;
    } else if (!allowed(csp, 'script-src', 'inline', url)) {
      block('script-src', 'inline');
      continue;
    }
    try {
      await planet.clock.track(load({ [`script-${i}.js`]: text }, `script-${i}.js`, world, {}));
    } catch (e) {
      if (!(e instanceof CodeError)) throw e;
      seen.said.push({ kind: 'error', what: e.message });
    }
  }

  return {
    ...main, seen, url,
    /** Fill in the form and send it. The scripts of the page hear about it first. */
    async submit(values, { to } = {}) {
      Object.assign(fields, values);
      seen.typed = { at: planet.now, values };
      const waiting = listeners.map((fn) => fn({ preventDefault() {}, target: form }));
      await Promise.allSettled(waiting);
      const action = to ?? attribute(/<form\b[^>]*>/i.exec(html)?.[0] ?? '', 'action') ?? url;
      if (!allowed(csp, 'form-action', action, url)) return block('form-action', action), null;
      return visitor.fetch(new URL(action, url).href, { method: 'POST', body: new URLSearchParams(fields).toString(), headers: { 'content-type': 'application/x-www-form-urlencoded' } });
    },
  };
}
