import { place } from '../../sim/geo.js';

/** Who answered, in words and in a color. Every color also has a word next to it. */
export const WHO = {
  origin: { word: 'the server on the mountain', short: 'server', color: 'var(--far)' },
  cache: { word: 'a cache nearby', short: 'cache', color: 'var(--near)' },
  browser: { word: 'the browser’s own cache', short: 'browser', color: 'var(--near)' },
  assets: { word: 'static files nearby', short: 'static file', color: 'var(--near)' },
  bucket: { word: 'R2', short: 'R2', color: 'var(--code)' },
  worker: { word: 'your Worker', short: 'Worker', color: 'var(--code)' },
  edge: { word: 'Cloudflare itself', short: 'Cloudflare', color: 'var(--soft)' },
  nobody: { word: 'nobody', short: 'nobody', color: 'var(--ink)' },
};
export const whoOf = (v) => (v.failed ? WHO.nobody : WHO[v.by] ?? WHO.nobody);
export const nameOf = (id) => {
  try {
    return id === 'quieto' ? 'the mountain' : place(id).name;
  } catch {
    return id;
  }
};
/** Nothing came, or an error of the site. A 404 or a "no" is an answer. */
export const broke = (v) => Boolean(v.failed) || v.status >= 500;
/** A short name for a visit: who it was, or where from. */
export const caller = (v) => v.who ?? nameOf(v.from);
export const good = (v) => !v.failed && v.status < 400;
