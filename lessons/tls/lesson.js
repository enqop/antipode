import { ms, count, TEN, oneEach } from '../kit.js';

const MODES = [{ value: 'off', label: 'Off' }, { value: 'flexible', label: 'Flexible' }, { value: 'full', label: 'Full' }, { value: 'strict', label: 'Full (strict)' }];
const CERTS = [{ value: '', label: 'none' }, { value: 'self-signed', label: 'home-made' }, { value: 'expired', label: 'expired' }, { value: 'origin-ca', label: 'from Cloudflare' }, { value: 'valid', label: 'public' }];
const zone = (ssl) => ({ ssl, records: [{ type: 'A', name: '@', content: '203.0.113.7', proxied: true, ttl: 300 }] });
const locked = (r, first) => r.visits.every((v) => v.spans.filter((s) => s.kind === 'hop' && (first ? s.name === 'the question' || s.name === 'the answer' : s.name.startsWith('to '))).every((s) => s.locked));

export default {
  id: 'tls',
  steps: [
    {
      title: 'Two halves of one road',
      text: `
The lock in your browser means two things. Nobody on the way can read what you send, and the other side has proved who it is, with a [[certificate]]. The method is called [[TLS]], and a page that uses it begins with \`https\`.

But since the last lesson the road has two halves: from the visitor to Cloudflare, and from Cloudflare to the mountain. The lock in the browser only speaks for the first. Cloudflare makes it for you, without asking.

For the second half there is a setting with four positions. By default, Cloudflare tests your server now and then and picks the safest one that works. You should still know what each of them means, so try them. The server on the mountain has no certificate of its own yet.`,
      knobs: [{ id: 'ssl', label: 'SSL/TLS mode', value: 'flexible', options: MODES }],
      views: ['journey', 'logs', 'planet'],
      scene: ({ k }) => ({ server: { https: false, cert: null }, zone: zone(k.ssl), people: [{ from: 'lisbon', path: k.ssl === 'off' ? 'http://quieto.example/' : '/' }] }),
      read: (r) => {
        const v = r.visits[0];
        const second = v.spans.find((s) => s.name.startsWith('to '));
        return [['Visitor to Cloudflare', v.spans.some((s) => s.kind === 'tls') ? 'private' : 'open'], ['Cloudflare to you', second ? (second.locked ? 'private' : 'open') : 'no connection'], ['Answer', String(v.status)]];
      },
      after: (r, k) => ({
        off: 'Nothing is private. Everybody between Lisbon and Chile can read along, and a browser warns its user.',
        flexible: 'It works, and the visitor sees a lock. But from Cloudflare to Chile, everything travels **in the open**: passwords too. The lock promises something that is only half true.',
        full: 'Error 521. Cloudflare wants to speak privately with the server, and the server does not know how. It needs a certificate.',
        strict: 'Error 521, for the same reason. The server has to learn to speak privately first.',
      })[k.ssl],
    },
    {
      title: 'Give the server a certificate',
      text: `
A certificate is a signed document: “this really is quieto.example”. What counts is who signed it.

You can sign one yourself, at home, in a minute. A public authority such as Let’s Encrypt signs one for free, and it runs out after some weeks, so somebody has to renew it. Cloudflare signs one that only Cloudflare trusts, and it is good for up to 15 years. Since only Cloudflare talks to your server now, that is enough.

Turn both knobs. Which combinations keep out somebody who pretends to be your server?`,
      knobs: [
        { id: 'cert', label: 'Certificate', value: 'self-signed', options: CERTS },
        { id: 'ssl', label: 'Mode', value: 'full', options: MODES.slice(1) },
      ],
      views: ['logs', 'journey'],
      goal: {
        say: 'Both halves private, and Cloudflare checks that it is really talking to your server.',
        test: (r, k) => (r.visits[0].failed || r.visits[0].status >= 400 ? `The visitor sees an error: ${r.visits[0].error?.code ?? r.visits[0].status}, ${r.visits[0].error?.message ?? ''}.` : k.ssl === 'strict' ? true : k.ssl === 'flexible' ? 'The second half is not private.' : 'It is private, but in this mode Cloudflare accepts any certificate, also one from an impostor.'),
        met: 'This is the setting to use for every real site: **Full (strict)**, with a certificate from Cloudflare or from a public authority.',
      },
      show: null,
      hints: ['Only one of the modes looks at who signed the certificate.', 'Choose Full (strict), and a certificate that Cloudflare can trust.'],
      scene: ({ k }) => ({ server: { https: Boolean(k.cert), cert: k.cert || null }, zone: zone(k.ssl), people: [{ from: 'lisbon' }] }),
      read: (r) => [['Answer', String(r.visits[0].status)], ['Second half', locked(r) && r.visits[0].status === 200 ? 'private' : r.visits[0].status === 200 ? 'open' : 'refused']],
    },
    {
      title: 'The loop',
      text: `
One day a colleague improves the server. Whoever arrives without encryption is sent to the \`https\` address. That is good advice in every handbook.

Cloudflare is still set to **Flexible**, because it always worked.`,
      guess: {
        ask: 'What does a visitor see who opens https://quieto.example?',
        options: ['The page, as before', 'The page, a little slower because of one extra trip', 'An error: too many redirects'],
        right: 2,
        why: (r) => `The browser gave up after ${r.visits[0].redirects} rounds. Cloudflare asks the server without encryption. The server says: come back with https. The visitor **is already using** https, so they come back in exactly the same way. And so on.`,
      },
      views: ['journey', 'planet', 'logs'],
      scene: () => ({ server: { https: true, cert: 'origin-ca', forceHttps: true }, zone: zone('flexible'), people: [{ from: 'lisbon' }] }),
      read: (r) => [['Redirects', String(r.visits[0].redirects)], ['Time until the browser gave up', ms(r.visits[0].ms)]],
    },
    {
      title: 'Get out of the loop',
      text: `
This is one of the most common problems with Cloudflare, and there are thousands of questions about it. Now you know what is going on, so you can solve it.

There is one more switch here, **Always Use HTTPS**. With it, Cloudflare sends visitors to the private address by itself, before your server hears of them. Then the server does not have to.`,
      knobs: [
        { id: 'ssl', label: 'Mode', value: 'flexible', options: MODES.slice(1) },
        { id: 'always', label: 'Always Use HTTPS', value: false, options: [{ value: false, label: 'off' }, { value: true, label: 'on' }] },
        { id: 'force', label: 'Server redirects', value: true, options: [{ value: true, label: 'yes' }, { value: false, label: 'no' }] },
      ],
      views: ['logs', 'journey'],
      goal: {
        say: 'Everybody gets the page, also people who type http://. And no half of the road is open.',
        test: (r) => (count(r.visits, (v) => v.failed) ? 'Somebody is still going in circles.' : !r.visits.every((v) => v.spans.filter((s) => s.name?.startsWith('to ')).every((s) => s.locked)) ? 'Everybody gets the page, but from Cloudflare to the server it travels in the open.' : r.visits.every((v) => v.spans.filter((s) => s.kind === 'tls').length) || 'Somebody still reads the page without encryption.'),
        met: 'The loop is gone, because the question now reaches the server the way the server wants it. The mode was the cause, and the redirect only made it visible.',
      },
      show: null,
      hints: ['The loop needs two things: a server that insists, and somebody who comes without encryption.', 'Do not remove the redirect first. Change how Cloudflare comes to the server.', 'Set the mode to Full or Full (strict). Then look at the person who typed http://. One switch sends them to the private address.'],
      scene: ({ k }) => ({ server: { https: true, cert: 'origin-ca', forceHttps: k.force }, zone: { ...zone(k.ssl), always_use_https: k.always }, people: [{ from: 'lisbon', name: 'types https' }, { from: 'berlin', name: 'types http', path: 'http://quieto.example/' }] }),
      read: (r) => r.visits.map((v) => [v.who, v.failed ? 'no page' : `${ms(v.ms)}`]),
    },
    {
      title: 'What does the lock cost?',
      text: `
Agreeing on a secret takes one more round trip. When the server was the only computer, that trip crossed the ocean. This is why people used to say that encryption makes a site slow.

Compare both ways, for ten cities.`,
      knobs: [{ id: 'proxied', label: 'Visitors talk to', value: false, options: [{ value: false, label: 'the mountain' }, { value: true, label: 'Cloudflare nearby' }] }],
      views: ['planet', 'journey'],
      scene: ({ k }) => ({ zone: { ssl: 'strict', records: [{ type: 'A', name: '@', content: '203.0.113.7', proxied: k.proxied, ttl: 300 }] }, people: oneEach(TEN) }),
      read: (r) => {
        const t = r.visits.map((v) => v.spans.filter((s) => s.kind === 'tls').reduce((n, s) => n + s.end - s.start, 0));
        return [['Agreeing on a secret, on average', ms(t.reduce((a, b) => a + b) / t.length)], ['Slowest', ms(Math.max(...t))]];
      },
      after: 'Near the visitor, the lock is almost free. There is no reason left to go without it.',
    },
  ],
  ends: {
    keep: 'The road has two halves. The lock in the browser speaks only for the first. **Full (strict)** makes both private and checks who is at the other end. If you see “too many redirects”, look at the mode before anything else.',
    use: ['Full (strict), always, with a certificate that Cloudflare or a public authority signed.', 'Always Use HTTPS, so that nobody gets the page in the open.'],
    not: ['Flexible. It exists for servers that cannot be changed. Everything travels in the open behind a lock that says otherwise.'],
    real: {
      title: 'On your own account',
      say: 'Both settings as a [[Terraform]] file. You find the same switches in the dashboard under SSL/TLS.',
      files: [['zone.tf', 'resource "cloudflare_zone_setting" "ssl" {\n  zone_id    = var.zone_id\n  setting_id = "ssl"\n  value      = "strict"\n}\n\nresource "cloudflare_zone_setting" "always_https" {\n  zone_id    = var.zone_id\n  setting_id = "always_use_https"\n  value      = "on"\n}']],
      after: 'Cloudflare’s own pages about this: [encryption modes](https://developers.cloudflare.com/ssl/origin-configuration/ssl-modes/) and [too many redirects](https://developers.cloudflare.com/ssl/troubleshooting/too-many-redirects/).',
    },
    connects: 'There are other ways to connect a server to Cloudflare. In the lesson about [[tunnel|tunnels]], the server opens the connection itself, and there is no door to encrypt.',
    ask: '/on-call My site says ERR_TOO_MANY_REDIRECTS since this morning. What do you need to know?',
  },
  recall: [
    { q: 'A site is set to Flexible, and the browser shows a lock. What is true?', options: ['It is private all the way from the visitor to your server.', 'It is private up to Cloudflare, and open from there to your server.', 'It is open up to Cloudflare, and private from there on.'], answer: 1, why: 'The lock only knows about its own half of the road.' },
    { q: '“Too many redirects.” Where do you look first?', options: ['In the code of the page', 'At the SSL/TLS mode', 'At the DNS record'], answer: 1, why: 'Flexible, together with a server that insists on https, is the classic loop.' },
  ],
};
