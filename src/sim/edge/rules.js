// The language of Cloudflare's rules:
//   http.request.uri.path contains "/admin" and not ip.src in {203.0.113.0/24}
// Turns an expression into a function, and says where it is wrong.

import { REAL_FIELDS, REAL_FUNCTIONS } from './real.js';

const TOKEN = /\s*(?:(#[^\n]*)|(r"[^"]*"|"(?:[^"\\]|\\.)*")|(\d+\.\d+\.\d+\.\d+(?:\/\d+)?|[\da-f]*:[\da-f:]+(?:\/\d+)?)|(-?\d+(?:\.\.-?\d+)?)|(\$[\w.]+)|([a-z][\w.]*)|(==|!=|<=|>=|&&|\|\||\^\^|[~<>!(){}[\],*]))/iy;

export class RuleError extends Error {
  constructor(message, at) {
    super(message);
    this.name = 'RuleError';
    this.at = at;
  }
}

function lex(src) {
  const out = [];
  TOKEN.lastIndex = 0;
  let at = 0;
  while (at < src.length) {
    if (!src.slice(at).trim()) break;
    TOKEN.lastIndex = at;
    const m = TOKEN.exec(src);
    if (!m) throw new RuleError(`This cannot be read: ${src.slice(at).trim().slice(0, 20)}`, at);
    at = TOKEN.lastIndex;
    const [, comment, text, ip, number, list, name, mark] = m;
    if (comment) continue;
    const start = at - (text ?? ip ?? number ?? list ?? name ?? mark).length;
    if (text != null) out.push({ t: 'text', v: text[0] === 'r' ? text.slice(2, -1) : text.slice(1, -1).replace(/\\(.)/g, '$1'), at: start });
    else if (ip != null) out.push({ t: 'ip', v: ip, at: start });
    else if (number != null) out.push({ t: number.includes('..') ? 'range' : 'number', v: number, at: start });
    else if (list != null) out.push({ t: 'list', v: list, at: start });
    else if (name != null) out.push({ t: 'name', v: name, at: start });
    else out.push({ t: 'mark', v: mark, at: start });
  }
  return out;
}

/** What a rule can ask about a request. The value is worked out when needed. */
export const FIELDS = {
  'http.host': (r) => r.url.hostname,
  'http.request.method': (r) => r.request.method,
  'http.request.uri': (r) => r.url.pathname + r.url.search,
  'http.request.uri.path': (r) => r.url.pathname,
  'http.request.uri.path.extension': (r) => /\.([^./]+)$/.exec(r.url.pathname)?.[1]?.toLowerCase() ?? '',
  'http.request.uri.query': (r) => r.url.search.slice(1),
  'http.request.full_uri': (r) => r.url.href,
  'http.user_agent': (r) => r.request.headers.get('user-agent') ?? '',
  'http.cookie': (r) => r.request.headers.get('cookie') ?? '',
  'http.referer': (r) => r.request.headers.get('referer') ?? '',
  'http.request.headers': (r) => Object.fromEntries([...r.request.headers].map(([k, v]) => [k, [v]])),
  // Not decoded: what the visitor has written is what the rule sees.
  'http.request.uri.args': (r) => {
    const out = Object.create(null);
    for (const pair of r.url.search.slice(1).split('&').filter(Boolean)) {
      const [k, ...v] = pair.split('=');
      (out[k] ??= []).push(v.join('='));
    }
    return out;
  },
  'http.request.uri.args.names': (r) => r.url.search.slice(1).split('&').filter(Boolean).map((p) => p.split('=')[0]),
  'http.request.uri.args.values': (r) => r.url.search.slice(1).split('&').filter(Boolean).map((p) => p.split('=').slice(1).join('=')),
  'http.request.body.raw': (r) => r.request.payload?.text ?? '',
  'http.request.body.size': (r) => r.request.payload?.size ?? 0,
  'ip.src': (r) => r.ip,
  'ip.src.country': (r) => r.country,
  'ip.src.asnum': (r) => r.asn ?? 64496,
  'ip.src.continent': (r) => r.continent ?? '',
  ssl: (r) => r.url.protocol === 'https:',
  'cf.client.bot': (r) => Boolean(r.bot?.verified),
  'cf.bot_management.score': (r) => r.bot?.score ?? 99,
  'cf.bot_management.verified_bot': (r) => Boolean(r.bot?.verified),
  'cf.waf.score': (r) => r.attack ?? 97,
  'cf.threat_score': () => 0,
  'cf.waf.credential_check.password_leaked': (r) => Boolean(r.leaked?.password),
  'cf.waf.credential_check.username_and_password_leaked': (r) => Boolean(r.leaked?.pair),
  'cf.bot_management.ja4': (r) => r.ja4 ?? '',
  'http.request.headers.names': (r) => [...r.request.headers].map(([k]) => k),
  'http.request.body.form': (r) => {
    const f = new URLSearchParams(r.request.payload?.text ?? '');
    return Object.fromEntries([...new Set(f.keys())].map((k) => [k, f.getAll(k)]));
  },
  'cf.colo.id': (r) => r.colo,
  'http.response.code': (r) => r.status,
};

/** The fields that hold a number. */
const NUMBERS = new Set(['ip.src.asnum', 'http.request.body.size', 'http.response.code', 'cf.bot_management.score', 'cf.waf.score', 'cf.threat_score']);

/** Some questions cost more: from which plan on they can be asked. 1 is Pro, 3 is Enterprise. */
const FROM = {
  'cf.waf.credential_check.username_and_password_leaked': 1, 'cf.waf.score': 3, 'cf.bot_management.score': 3, 'cf.bot_management.ja4': 3, 'cf.bot_management.verified_bot': 3,
};
const PLAN = ['free', 'Pro', 'Business', 'Enterprise'];

const FUNCTIONS = {
  lower: (s) => String(s).toLowerCase(),
  upper: (s) => String(s).toUpperCase(),
  len: (s) => s.length,
  starts_with: (s, x) => String(s).startsWith(x),
  ends_with: (s, x) => String(s).endsWith(x),
  concat: (...s) => s.join(''),
  url_decode: (s) => {
    try {
      return decodeURIComponent(s);
    } catch {
      return s;
    }
  },
  lookup_json_string: (s, ...path) => {
    try {
      const v = path.reduce((o, k) => o?.[k], JSON.parse(s));
      return typeof v === 'string' ? v : '';
    } catch {
      return '';
    }
  },
  substring: (s, a, b) => String(s).slice(Number(a), b == null ? undefined : Number(b)),
  regex_replace: (s, a, b) => String(s).replace(new RegExp(a), b),
  any: (list) => list !== NIL && [list].flat().some(Boolean),
  all: (list) => list !== NIL && [list].flat().every(Boolean),
};

const COMPARE = {
  eq: '==', '==': '==', ne: '!=', '!=': '!=', lt: '<', '<': '<', le: '<=', '<=': '<=', gt: '>', '>': '>', ge: '>=', '>=': '>=',
  contains: 'contains', matches: 'matches', '~': 'matches', in: 'in', wildcard: 'wildcard',
};

export function compile(src, { regex = true, fields = null, level = 3 } = {}) {
  const T = lex(src);
  let i = 0;
  const peek = (v) => T[i] && (T[i].t === 'mark' || T[i].t === 'name') && T[i].v.toLowerCase() === v;
  const take = (v) => (peek(v) ? T[i++] : null);
  const want = (v) => take(v) ?? fail(`Expected ${v} here`);
  const fail = (text) => {
    throw new RuleError(`${text}${T[i] ? `, but found ${T[i].v}` : ', but the expression ends'}.`, T[i]?.at ?? src.length);
  };

  const or = () => {
    let a = xor();
    while (take('or') || take('||')) {
      const [x, y] = [a, xor()];
      a = (r) => x(r) || y(r);
    }
    return a;
  };
  const xor = () => {
    let a = and();
    while (take('xor') || take('^^')) {
      const [x, y] = [a, and()];
      a = (r) => Boolean(x(r)) !== Boolean(y(r));
    }
    return a;
  };
  const and = () => {
    let a = not();
    while (take('and') || take('&&')) {
      const [x, y] = [a, not()];
      a = (r) => x(r) && y(r);
    }
    return a;
  };
  const not = () => {
    if (take('not') || take('!')) {
      const x = not();
      return (r) => !x(r);
    }
    return compare();
  };

  const compare = () => {
    if (peek('(')) {
      i++;
      const x = or();
      want(')');
      return x;
    }
    const left = value();
    if (take('strict')) {
      want('wildcard');
      return wild(left, true);
    }
    const op = T[i] && COMPARE[T[i].v.toLowerCase?.()];
    if (!op) return (r) => {
      const v = left(r);
      return v === NIL ? NIL : Array.isArray(v) ? v : Boolean(v);
    };
    i++;
    // Cloudflare does not compare an address or a number with a text.
    const bare = (x) => {
      if (x?.t !== 'text' || !left.kind) return;
      throw new RuleError(left.kind === 'ip' ? `An address stands without quotes: write ${x.v}, and not "${x.v}".` : `A number stands without quotes: write ${x.v}, and not "${x.v}".`, x.at);
    };
    if (op === 'in') return within(left, bare);
    if (op === 'wildcard') return wild(left, false);
    const start = T[i];
    const right = value();
    bare(start);
    if (op === 'matches') {
      if (!regex) {
        i--;
        throw new RuleError('Regular expressions (matches) need a Business plan or higher. On this plan, use contains, starts_with() or wildcard.', start?.at ?? 0);
      }
      let re;
      try {
        re = new RegExp(right({}));
      } catch (e) {
        throw new RuleError(`This is not a valid regular expression: ${e.message}`, start.at);
      }
      return lift(left, (v) => re.test(v));
    }
    const test = {
      '==': (a, b) => same(a, b), '!=': (a, b) => !same(a, b), '<': (a, b) => a < b, '<=': (a, b) => a <= b, '>': (a, b) => a > b, '>=': (a, b) => a >= b,
      contains: (a, b) => String(a).includes(String(b)),
    }[op];
    return lift(left, (v, r) => test(v, right(r)));
  };
  /** `headers["x"][*] == "y"` compares every value of the list. */
  const lift = (left, test) => (r) => {
    const v = left(r);
    if (v === NIL) return NIL;
    return Array.isArray(v) ? v.map((x) => test(x, r)) : test(v, r);
  };
  const wild = (left, strict) => {
    const pattern = T[i]?.t === 'text' ? T[i++].v : fail('Expected a text with * in it');
    const re = new RegExp(`^${pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')}$`, strict ? 's' : 'is');
    return lift(left, (v) => re.test(v));
  };
  const within = (left, bare) => {
    if (T[i]?.t === 'list') {
      const name = T[i++].v;
      return (r) => (r.lists?.[name.slice(1)] ?? []).some((x) => covers(x, left(r)));
    }
    want('{');
    const items = [];
    while (T[i] && !peek('}')) {
      if (!['text', 'number', 'range', 'ip'].includes(T[i].t)) fail('Inside { } there can be texts, numbers and addresses, separated by spaces');
      bare(T[i]);
      items.push(T[i++]);
    }
    want('}');
    return lift(left, (v) => items.some((x) => {
      if (x.t === 'range') {
        const [a, b] = x.v.split('..').map(Number);
        return v >= a && v <= b;
      }
      return x.t === 'ip' ? covers(x.v, v) : same(v, x.t === 'number' ? Number(x.v) : x.v);
    }));
  };

  const value = () => {
    const t = T[i++];
    if (!t) return i--, fail('Something is missing');
    if (t.t === 'text') return () => t.v;
    if (t.t === 'number') return () => Number(t.v);
    if (t.t === 'ip') return () => t.v;
    if (t.t === 'name') {
      if (t.v === 'true') return () => true;
      if (t.v === 'false') return () => false;
      if (peek('(')) {
        const fn = FUNCTIONS[t.v];
        if (!fn && REAL_FUNCTIONS.has(t.v)) throw new RuleError(`${t.v}() is a real function of Cloudflare, but it is not in this simulator. On a real site, this rule may be fine.`, t.at);
        if (!fn) throw new RuleError(`There is no function called ${t.v}().`, t.at);
        i++;
        const args = [];
        while (!peek(')')) {
          args.push(t.v === 'any' || t.v === 'all' ? or() : value());
          if (!take(',')) break;
        }
        want(')');
        return (r) => {
          const a = args.map((x) => x(r));
          if (a[0] === NIL && t.v !== 'any' && t.v !== 'all') return NIL;
          return Array.isArray(a[0]) && t.v !== 'any' && t.v !== 'all' && t.v !== 'len' ? a[0].map((x) => fn(x, ...a.slice(1))) : fn(...a);
        };
      }
      const field = FIELDS[t.v];
      if (!field && REAL_FIELDS.has(t.v)) throw new RuleError(`${t.v} is a real field of Cloudflare, but it is not in this simulator. On a real site, this rule may be fine.`, t.at);
      if (!field) {
        const close = Object.keys(FIELDS).filter((f) => f.split('.').at(-1) === t.v.split('.').at(-1))[0];
        throw new RuleError(`There is no field called ${t.v}.${close ? ` Did you mean ${close}?` : ''}`, t.at);
      }
      if (FROM[t.v] > level) throw new RuleError(`${t.v} can be used from the ${PLAN[FROM[t.v]]} plan on.`, t.at);
      if (fields && !fields.includes(t.v)) throw new RuleError(`${t.v} is not available here on this plan. You can use ${fields.join(', ')}.`, t.at);
      const path = [];
      while (take('[')) {
        const k = T[i++];
        path.push(k?.v === '*' ? '*' : k?.v);
        want(']');
      }
      const read = (r) => {
        let v = field(r);
        for (const k of path) v = k === '*' ? (v == null ? NIL : [v].flat()) : v?.[k];
        return v ?? '';
      };
      return Object.assign(read, { kind: t.v === 'ip.src' ? 'ip' : NUMBERS.has(t.v) ? 'number' : null });
    }
    i--;
    return fail('Expected a field, a text or a number');
  };

  if (!T.length) throw new RuleError('The expression is empty.', 0);
  const run = or();
  if (i < T.length) fail('Expected and, or, or the end');
  return (r) => run(r) !== NIL && Boolean(run(r));
}

/** What `args["x"][*]` is when there is no x. Nothing is true about it. */
const NIL = Symbol('missing');

const same = (a, b) => (typeof a === 'number' || typeof b === 'number' ? Number(a) === Number(b) : a === b);

/** Is this address inside that network? */
export function covers(net, ip) {
  const [base, bits] = String(net).split('/');
  if (!bits) return base === ip;
  if (base.includes(':') !== String(ip).includes(':')) return false;
  const a = binary(base);
  const b = binary(String(ip));
  return a.slice(0, Number(bits)) === b.slice(0, Number(bits));
}
function binary(ip) {
  if (!ip.includes(':')) return ip.split('.').map((n) => Number(n).toString(2).padStart(8, '0')).join('');
  const [l, r = ''] = ip.split('::');
  const left = l ? l.split(':') : [];
  const right = r ? r.split(':') : [];
  const all = ip.includes('::') ? [...left, ...new Array(8 - left.length - right.length).fill('0'), ...right] : left;
  return all.map((h) => parseInt(h || '0', 16).toString(2).padStart(16, '0')).join('');
}
