// The cache of one data center, and the question every request asks it:
// do you still have this?

import { MODEL } from '../numbers.js';
import { Response, directives } from '../http.js';

/** Files that Cloudflare keeps without being told to. It decides by the ending
 *  of the name. Pages and JSON are not on the list. */
const ENDINGS = new Set(
  `7z avi avif apk bin bmp bz2 class css csv dmg doc docx ejs eot eps exe flac gif gz ico iso jar jpg jpeg js mid midi mkv mp3
   mp4 ogg otf pdf pict pls png ppt pptx ps rar svg svgz swf tar tif tiff ttf webm webp woff woff2 xls xlsx zip zst`.split(/\s+/),
);

export const isStatic = (path) => ENDINGS.has(/\.([a-z0-9]+)$/i.exec(path)?.[1]?.toLowerCase());

/** May this be kept, for how long, and what do we call it if not? */
export function decide(planet, path, response, { eligible, edgeTtl, statusTtl, pass, rule } = {}) {
  if (!(eligible ?? isStatic(path))) return { status: 'DYNAMIC' };
  if (edgeTtl != null && response.status < 400) return { keep: edgeTtl };
  const cc = directives(response.headers.get('cloudflare-cdn-cache-control') ?? response.headers.get('cdn-cache-control') ?? response.headers.get('cache-control'));
  if (cc['no-store'] || cc.private || cc['no-cache']) return { status: 'BYPASS' };
  // A cookie is meant for one person. Only a rule that names a time says: keep the page anyway, without the cookie.
  if (response.headers.has('set-cookie')) return statusTtl?.[response.status] != null ? { keep: statusTtl[response.status] } : { status: rule ? 'MISS' : 'BYPASS' };
  // The same for an answer to somebody who has shown a pass, unless the server says that it is for everybody.
  if (pass && !cc.public && !cc['must-revalidate'] && cc['s-maxage'] == null) return { status: 'BYPASS' };
  const said = cc['s-maxage'] ?? cc['max-age'];
  if (said != null) {
    return said > 0
      ? { keep: said, stale: cc['s-maxage'] == null ? cc['stale-while-revalidate'] : 0, onError: cc['stale-if-error'] }
      : { status: 'BYPASS' };
  }
  const s = response.status;
  const t = (id) => planet.fact(`cache.ttl.${id}`).v;
  if (statusTtl?.[s] != null) return { keep: statusTtl[s] };
  if (s === 200 || s === 206 || s === 301) return { keep: t(200) };
  if (s === 302 || s === 303) return { keep: t(302) };
  if (s === 404 || s === 410) return { keep: t(404) };
  return { status: 'BYPASS' };
}

export class ColoCache {
  entries = new Map();
  waiting = new Map();
  constructor(planet, at, name = 'cache') {
    this.planet = planet;
    this.at = at;
    this.name = name;
  }

  copy(e, status) {
    const r = new Response(null, { status: e.response.status, headers: e.response.headers });
    r.payload = e.response.payload && { ...e.response.payload };
    r.headers.set('cf-cache-status', status);
    r.headers.set('age', String(Math.floor((this.planet.now - e.stored) / 1000)));
    return r;
  }

  put(key, response, { keep, stale = 0, onError = 0 }) {
    const kept = new Response(null, { status: response.status, headers: response.headers });
    const { wait, ...payload } = response.payload ?? {};
    kept.payload = response.payload ? payload : null;
    kept.headers.delete('cf-cache-status');
    const now = this.planet.now;
    this.entries.set(key, {
      response: kept, stored: now, fresh: now + keep * 1000, stale: now + (keep + stale) * 1000, onError: now + (keep + onError) * 1000,
      tags: (response.headers.get('cache-tag') ?? '').split(',').map((t) => t.trim()).filter(Boolean),
    });
    this.planet.event('cache.store', { colo: this.at.id, key, keep });
  }

  /**
   * Answer from here if possible. Otherwise ask `next`, and let everybody else
   * who wants the same thing at the same moment wait for that one answer.
   */
  async get(key, trace, rules, next) {
    const { planet, entries, waiting } = this;
    const look = trace.open('cache', this.name, { at: this.at.id });
    await planet.sleep(MODEL.cacheWork);
    const e = entries.get(key);
    const now = planet.now;

    if (e && now < e.fresh) {
      trace.close(look, { note: 'HIT' });
      return this.copy(e, 'HIT');
    }
    if (e && now < e.stale) {
      // Old but good enough: answer now, get a new one behind the visitor's back.
      const first = !waiting.has(key);
      trace.close(look, { note: first ? 'STALE' : 'UPDATING' });
      if (first) planet.clock.at(now, () => void this.#fetch(key, rules, next, null).catch(() => {}), null);
      return this.copy(e, first ? 'STALE' : 'UPDATING');
    }
    if (waiting.has(key)) {
      trace.close(look, { note: 'somebody is already asking' });
      const wait = trace.open('wait', 'wait for the same answer', { at: this.at.id });
      await planet.clock.join(waiting.get(key));
      trace.close(wait);
      const got = entries.get(key);
      if (got && planet.now < got.fresh) return this.copy(got, 'HIT');
      // It could not be kept, so waiting was for nothing. Ask alone.
      const { response } = await next(trace);
      response.headers.set('cf-cache-status', 'BYPASS');
      return response;
    }
    trace.close(look, { note: e ? 'EXPIRED' : 'MISS' });
    const r = await this.#fetch(key, rules, next, trace);
    if (e && r.status >= 500 && now < e.onError) return this.copy(e, 'STALE');
    r.headers.set('cf-cache-status', r.kept ? (e ? 'EXPIRED' : 'MISS') : r.verdict);
    return r;
  }

  async #fetch(key, rules, next, trace) {
    let open;
    this.waiting.set(key, new Promise((r) => (open = r)));
    try {
      const { response } = await next(trace);
      const verdict = response.kept === false ? { status: response.verdict } : decide(this.planet, new URL(key).pathname, response, rules);
      if (verdict.keep) {
        response.headers.delete('set-cookie');
        this.put(key, response, verdict);
      }
      response.kept = Boolean(verdict.keep);
      response.verdict = verdict.status;
      return response;
    } finally {
      this.waiting.delete(key);
      open();
    }
  }

  purge(match) {
    for (const [k, e] of this.entries) if (match(k, e)) this.entries.delete(k);
  }
}
