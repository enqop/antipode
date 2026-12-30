// Letters. Anybody can write any name on an envelope. What the post office of the
// reader can do is look into the DNS of that name and compare: may this computer
// send for this domain, is the signature right, and what does the owner of the
// domain want to happen if not? This is SPF, DKIM and DMARC, in that order.

const ip4 = (s) => s.split('.').reduce((n, x) => n * 256 + Number(x), 0);
/** Is this address in this range? `198.51.100.0/24`, or a single address. */
export function within(ip, range) {
  const [base, bits = 32] = range.split('/');
  const size = 2 ** (32 - Number(bits));
  return Math.floor(ip4(ip) / size) === Math.floor(ip4(base) / size);
}

/** The domain that somebody has bought: news.quieto.example belongs to quieto.example. */
const owner = (domain) => domain.split('.').slice(-2).join('.');
const domainOf = (address) => address.split('@').pop().toLowerCase();
/** "v=DMARC1; p=none; rua=…" as an object. */
const tags = (text) => Object.fromEntries(text.split(';').map((t) => t.trim()).filter(Boolean).map((t) => [t.slice(0, t.indexOf('=')).trim().toLowerCase(), t.slice(t.indexOf('=') + 1).trim()]));

/** All TXT records of a name: from the zone, or from the DNS of others. Follows a CNAME. */
export function lookup(zone, elsewhere = {}) {
  const full = (name) => (name === '@' ? zone.name : name.endsWith(zone.name) ? name : `${name}.${zone.name}`);
  const ask = (name, deep = 0) => {
    const mine = (zone.records ?? []).filter((r) => full(r.name) === name);
    const found = [...mine.filter((r) => r.type === 'TXT').map((r) => String(r.content).replace(/^"|"$/g, '')), ...[elsewhere[name] ?? []].flat()];
    const alias = mine.find((r) => r.type === 'CNAME');
    return !found.length && alias && deep < 5 ? ask(alias.content, deep + 1) : found;
  };
  return ask;
}

/** May this computer send for this domain? */
export function spf(domain, ip, txt) {
  let asked = 0;
  const check = (name) => {
    const records = txt(name).filter((t) => /^v=spf1(\s|$)/i.test(t));
    if (!records.length) return 'none';
    if (records.length > 1) return 'permerror'; // two SPF records count as a mistake, and then none of them counts
    for (const term of records[0].split(/\s+/).slice(1)) {
      const [, sign, what, value] = /^([+?~-]?)(\w+)(?:[:=](.+))?$/.exec(term) ?? [];
      const says = { '+': 'pass', '': 'pass', '-': 'fail', '~': 'softfail', '?': 'neutral' }[sign];
      if (what === 'all') return says;
      if (what === 'ip4' && within(ip, value)) return says;
      if (what === 'include') {
        if (++asked > 10) return 'permerror';
        const r = check(value);
        if (r === 'pass') return says;
        if (r === 'permerror' || r === 'none') return 'permerror';
      }
      if (what === 'redirect') return check(value);
    }
    return 'neutral';
  };
  return check(domain);
}

/** Is the signature right? The key is in the DNS of whoever has signed. */
export function dkim({ d, s, key }, txt) {
  const at = `${s}._domainkey.${d}`;
  const record = txt(at)[0];
  if (!record) return { d, s, at, result: 'none' };
  return { d, s, at, result: tags(record).p === key ? 'pass' : 'fail' };
}

/**
 * What the post office of the reader does with a letter.
 * from      the name that the reader sees
 * envelope  the address for letters that come back. Nobody sees it, and SPF looks only here.
 * signs     who has signed: [{ d, s, key }]
 */
export function arrive(letter, txt) {
  const { from, envelope = from, ip, signs = [] } = letter;
  const seen = domainOf(from);
  const a = { domain: domainOf(envelope), result: spf(domainOf(envelope), ip, txt) };
  const b = signs.map((x) => dkim(x, txt));
  const record = [seen, owner(seen)].map((n) => txt(`_dmarc.${n}`).find((t) => /^v=DMARC1/i.test(t))).find(Boolean);
  // It is not enough that something is right. It has to be right for the name that the reader sees.
  const spfFits = a.result === 'pass' && owner(a.domain) === owner(seen);
  const dkimFits = b.some((x) => x.result === 'pass' && owner(x.d) === owner(seen));
  const policy = record ? (tags(record).p ?? 'none').toLowerCase() : null;
  const proven = spfFits || dkimFits;
  const where = proven ? 'inbox' : policy === 'reject' ? 'refused' : policy === 'quarantine' ? 'spam' : !record && a.result === 'fail' ? 'spam' : 'inbox';
  return { ...letter, spf: { ...a, fits: spfFits }, dkim: b, dkimFits, dmarc: { policy, result: !record ? 'none' : proven ? 'pass' : 'fail' }, proven, where };
}
