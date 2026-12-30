// A server that is not Cloudflare's: a computer with an address, that can do a
// few things at a time, at the end of a line that only carries so much.

import { Response, file } from '../http.js';
import { place } from '../geo.js';
import { push } from '../numbers.js';

export class Server {
  busy = 0;
  line = []; // requests waiting for a free hand
  uplinkFree = 0;
  requests = 0;
  sent = 0;
  most = 0;
  samples = [];

  constructor(planet, options = {}) {
    const {
      ip = '203.0.113.7', at = planet.home, ms = 40, hands = 8, backlog = 256, uplink = 100, up = true,
      https = true, cert = 'valid', forceHttps = false, firewall = 'open', handle, name = 'the server', port, hostname, empty = false, foreign = false,
    } = options;
    Object.assign(this, { planet, ip, at: place(at), ms, hands, backlog, uplink, up, https, cert, forceHttps, firewall, handle, name, port, hostname, empty, foreign });
  }

  /** Answer one request. Returns the response and how long its last byte takes to leave. */
  async serve(request, trace, { secure = true, hidden = false, who } = {}) {
    const { planet } = this;
    this.requests++;
    if (!this.foreign) planet.meter('origin.requests');
    const span = trace.open('origin', this.name, { at: this.at.id });
    if (this.busy >= this.hands) {
      if (this.line.length >= this.backlog) {
        trace.close(span, { failed: 'too many waiting' });
        return null;
      }
      this.#sample();
      await planet.clock.join(new Promise((r) => this.line.push(r)));
      span.waited = planet.now - span.start;
    } else this.busy++;
    this.#sample();

    let response;
    if (this.forceHttps && !secure) {
      const url = new URL(request.url);
      url.protocol = 'https:';
      response = Response.redirect(url.href, 301);
    } else {
      const work = typeof this.ms === 'function' ? this.ms(request, this) : this.ms;
      await planet.sleep(work);
      try {
        response = (await this.handle?.(request, this, who)) ?? standard(request);
      } catch (e) {
        response = new Response(`Internal Server Error: ${e.message}`, { status: 500 });
      }
    }
    if (request.method === 'HEAD') response.payload = null;

    this.busy--;
    if (this.line.length) (this.busy++, this.line.shift()());
    this.#sample();
    trace.close(span, { status: response.status, ...(span.waited > 1 && { note: `waited ${Math.round(span.waited)} ms in line` }) });

    // All answers leave through the same line, one after the other.
    const size = (response.payload?.size ?? 0) + 400;
    this.sent += size;
    if (!this.foreign) planet.meter('origin.bytes', size);
    const start = Math.max(planet.now, this.uplinkFree);
    this.uplinkFree = start + push(size, this.uplink);
    const lag = this.uplinkFree - planet.now;
    return { response, lag, hidden };
  }

  #sample() {
    this.most = Math.max(this.most, this.busy + this.line.length);
    this.samples.push({ at: this.planet.now, busy: this.busy, waiting: this.line.length });
  }
}

const standard = (request) => {
  const { pathname } = new URL(request.url);
  if (/\.(jpe?g|png|webp)$/.test(pathname)) {
    return new Response(file(3_800_000, `the photo ${pathname}`), { headers: { 'content-type': 'image/jpeg' } });
  }
  return new Response(`<h1>Quieto Observatory</h1><p>${pathname}</p>`, { headers: { 'content-type': 'text/html; charset=utf-8' } });
};
