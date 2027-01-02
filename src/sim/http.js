// Requests and responses as Workers know them. Browsers and Node have their own,
// but those refuse some things that Workers allow (a 101 response, reading
// cookies) and read bodies on a clock that is not ours.

const encoder = new TextEncoder();
const decoder = new TextDecoder();

export const sizeOf = (s) => encoder.encode(s).length;

/** A body handed around as a stream. It is a real one, and the simulation can
 *  look inside without having to drain it. */
class Stream extends ReadableStream {
  constructor(payload) {
    super({
      async pull(c) {
        const bytes = await bytesOf(payload);
        if (bytes.length) c.enqueue(bytes);
        c.close();
      },
    });
    this.payload = payload;
  }
}

/** An error knows where it happened. Of that, keep what is in the Worker's own files. */
export const tidy = (s) => (!/\n\s+at |\\n\s+at /.test(s) ? s : s.replace(/(\\n|\n)\s+at (?:async )?(?:([\w.$<> ]+?) \()?([^\s()"\\]+)[^\n"\\]*/g, (_, line, name, where) => {
  const own = /antipode-\d+\/([^\s)]+)/.exec(where)?.[1];
  return own ? `${line}    at ${name ? `${name} (${own})` : own}` : '';
}));

/** Whatever was given as a body, as { text | bytes | stream, size }. */
export function payloadOf(body) {
  if (body == null) return null;
  if (typeof body === 'string') body = tidy(body);
  if (typeof body === 'string') return { text: body, size: sizeOf(body) };
  if (body instanceof Stream) return body.locked ? { stream: body, size: 0 } : body.payload;
  if (body instanceof ReadableStream) return { stream: body, size: 0 };
  if (body instanceof ArrayBuffer) return { bytes: new Uint8Array(body), size: body.byteLength };
  if (ArrayBuffer.isView(body)) {
    return { bytes: new Uint8Array(body.buffer, body.byteOffset, body.byteLength), size: body.byteLength };
  }
  if (body instanceof URLSearchParams) {
    return { text: String(body), size: String(body).length, type: 'application/x-www-form-urlencoded;charset=UTF-8' };
  }
  if (body instanceof FormData) return { form: body, size: 200, type: 'multipart/form-data; boundary=quieto' };
  if (body.size != null && (body.kind || body.text != null)) return body;
  return { text: String(body), size: sizeOf(String(body)), type: 'text/plain;charset=UTF-8' };
}

/** A big file whose content nobody will look at: only its size matters. */
export const file = (size, kind = 'a photo') => ({ size, kind });

async function drain(stream) {
  const parts = [];
  let size = 0;
  for (const reader = stream.getReader(); ; ) {
    const { done, value } = await reader.read();
    if (done) break;
    const bytes = typeof value === 'string' ? encoder.encode(value) : value;
    parts.push(bytes);
    size += bytes.length;
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const p of parts) (out.set(p, at), (at += p.length));
  return out;
}

export async function bytesOf(p) {
  if (!p) return new Uint8Array();
  if (p.stream) {
    p.bytes = await drain(p.stream);
    p.size = p.bytes.length;
    p.stream = null;
  }
  return p.bytes ?? encoder.encode(await textOf(p));
}

export async function textOf(p) {
  if (!p) return '';
  if (p.text != null) return p.text;
  if (p.stream) await bytesOf(p);
  if (p.bytes) return decoder.decode(p.bytes);
  if (p.form) return new URLSearchParams([...p.form].filter(([, v]) => typeof v === 'string')).toString();
  return `(${p.kind}, ${bytes(p.size)})`;
}

export const bytes = (n) =>
  n < 1000 ? `${n} B` : n < 1e6 ? `${+(n / 1e3).toFixed(n < 1e4 ? 1 : 0)} KB` : n < 1e9 ? `${+(n / 1e6).toFixed(1)} MB` : `${+(n / 1e9).toFixed(1)} GB`;

class Body {
  payload = null;
  bodyUsed = false;

  #take() {
    if (this.bodyUsed) {
      throw new TypeError('Body has already been used. It can only be used once. Use tee() first if you need to read it twice.');
    }
    if (this.payload) this.bodyUsed = true;
    return this.payload;
  }
  get body() {
    return this.payload && (this.stream ??= new Stream(this.payload));
  }
  async text() {
    return textOf(this.#take());
  }
  async json() {
    return JSON.parse(await this.text());
  }
  async bytes() {
    return bytesOf(this.#take());
  }
  async arrayBuffer() {
    const b = await this.bytes();
    return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
  }
  async blob() {
    return new Blob([await this.bytes()], { type: this.headers.get('content-type') ?? '' });
  }
  async formData() {
    const p = this.#take();
    if (p?.form) return p.form;
    const form = new FormData();
    for (const [k, v] of new URLSearchParams(await textOf(p))) form.append(k, v);
    return form;
  }
}

/** Headers of something that came from somewhere else can be read, not changed. */
class FixedHeaders extends Headers {
  #fixed = false;
  get fixed() {
    return this.#fixed;
  }
  fix() {
    this.#fixed = true;
    return this;
  }
  #check() {
    if (this.#fixed) throw new TypeError("Can't modify immutable headers.");
  }
  set(k, v) {
    this.#check();
    super.set(k, v);
  }
  append(k, v) {
    this.#check();
    super.append(k, v);
  }
  delete(k) {
    this.#check();
    super.delete(k);
  }
}

export class Request extends Body {
  constructor(input, init = {}) {
    super();
    const from = input instanceof Request ? input : null;
    this.url = from && !init.url ? from.url : new URL(init.url ?? String(input)).href;
    this.method = String(init.method ?? from?.method ?? 'GET').toUpperCase();
    this.headers = new Headers(init.headers ?? from?.headers);
    this.redirect = init.redirect ?? from?.redirect ?? 'follow';
    this.signal = init.signal ?? from?.signal ?? new AbortController().signal;
    this.cf = init.cf ?? from?.cf;
    this.payload = payloadOf(init.body) ?? (from && !from.bodyUsed ? from.payload : null);
    if (this.payload && (this.method === 'GET' || this.method === 'HEAD')) {
      if (init.body != null) throw new TypeError('Request with a GET or HEAD method cannot have a body.');
      this.payload = null;
    }
    if (this.payload?.type && !this.headers.has('content-type')) this.headers.set('content-type', this.payload.type);
  }
  clone() {
    const twin = new Request(this);
    return this.headers.fixed ? knocked(twin) : twin;
  }
}

export class Response extends Body {
  constructor(body = null, init = {}) {
    super();
    this.status = init.status ?? 200;
    if (!(this.status >= 200 && this.status <= 599) && this.status !== 101) {
      throw new RangeError('Responses may only be constructed with status codes in the range 200 to 599, inclusive.');
    }
    this.statusText = init.statusText ?? '';
    this.headers = new Headers(init.headers);
    this.webSocket = init.webSocket ?? null;
    this.cf = init.cf;
    this.payload = payloadOf(body);
    if (this.payload && [101, 204, 205, 304].includes(this.status)) {
      throw new TypeError(`Response with null body status (101, 204, 205, or 304) cannot have a body.`);
    }
    if (this.payload && !this.headers.has('content-type')) {
      const type = this.payload.type ?? (typeof body === 'string' ? 'text/plain;charset=UTF-8' : null);
      if (type) this.headers.set('content-type', type);
    }
  }
  get ok() {
    return this.status >= 200 && this.status < 300;
  }
  clone() {
    if (this.bodyUsed) throw new TypeError('Cannot clone a response whose body has already been used.');
    const twin = new Response(null, this);
    twin.payload = this.payload;
    if (this.headers.fixed) twin.headers = new FixedHeaders(twin.headers).fix();
    return twin;
  }
  static json(value, init = {}) {
    const headers = new Headers(init.headers);
    if (!headers.has('content-type')) headers.set('content-type', 'application/json');
    return new Response(JSON.stringify(value), { ...init, headers });
  }
  static redirect(url, status = 302) {
    if (![301, 302, 303, 307, 308].includes(status)) throw new RangeError(`${status} is not a redirect status code. It must be one of: 301, 302, 303, 307, or 308.`);
    return new Response(null, { status, headers: { location: String(url) } });
  }
  static error() {
    return new Response(null, { status: 500 });
  }
}

/** A request as it arrives at a Worker: headers fixed. Whoever wants to change them makes a new Request(request). */
export function knocked(request) {
  request.headers = new FixedHeaders(request.headers).fix();
  return request;
}

/** A response as it arrives from fetch(): same content, headers fixed. */
export function arrived(r, url) {
  const out = new Response(null, { status: r.status, statusText: r.statusText, webSocket: r.webSocket, cf: r.cf });
  out.headers = new FixedHeaders(r.headers).fix();
  out.payload = r.payload;
  out.url = url;
  return out;
}

/** cache-control as an object: { 'max-age': 60, public: true } */
export function directives(value) {
  const out = {};
  for (const part of (value ?? '').split(',')) {
    const [k, v] = part.trim().toLowerCase().split('=');
    if (k) out[k] = v === undefined ? true : Number(v.replace(/"/g, ''));
  }
  return out;
}
