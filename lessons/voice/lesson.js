import { Response } from '../kit.js';
import { bookings } from '../members.js';

/** The DNS of other people. */
const txt = {
  '_spf.mailhost.example': 'v=spf1 ip4:198.51.100.30 -all', 'mail.example': 'v=spf1 ip4:198.51.100.40 -all', '_dmarc.mail.example': 'v=DMARC1; p=reject', 'm1._domainkey.mail.example': 'v=DKIM1; p=MAILEXAMPLE',
  'posta.example': 'v=spf1 ip4:198.51.100.77 -all', 'quieto.dkim.posta.example': 'v=DKIM1; k=rsa; p=MIIBIjANposta',
  // The stranger has done its homework. Its own domain is in perfect order.
  'quieto-observatory.example': 'v=spf1 ip4:203.0.113.99 -all', '_dmarc.quieto-observatory.example': 'v=DMARC1; p=reject', 's1._domainkey.quieto-observatory.example': 'v=DKIM1; p=STRANGER',
};
const HOST = { ip: '198.51.100.30', signs: [{ d: 'quieto.example', s: 'mh', key: 'MIIBIjANmailhost' }] };
const roof = { by: 'Inés', name: 'Inés Valdivia', from: 'ines@quieto.example', ...HOST, subject: 'The roof, again', text: 'It squeaks when it is cold. Can you call the company tomorrow morning?' };
const news = { by: 'Posta, our newsletter service', name: 'Quieto Observatory', from: 'news@quieto.example', envelope: 'bounce@posta.example', ip: '198.51.100.77', signs: [{ d: 'quieto.example', s: 'posta', key: 'MIIBIjANposta' }], subject: 'January: Jupiter comes closer', text: 'Dear friends of the night sky, in January it is worth getting up early.' };
const PAY = { by: 'the stranger', false: true, name: 'Inés Valdivia', subject: 'Before I board', text: 'The bill for the new mirror has to be paid today. They have a new account number, it is in the attachment. I am at the airport and cannot talk. Thank you!' };
const forged = { ...PAY, from: 'ines@quieto.example', ip: '203.0.113.99' };
const WAYS = {
  own: forged,
  like: { ...PAY, from: 'ines@quieto-observatory.example', ip: '203.0.113.99', signs: [{ d: 'quieto-observatory.example', s: 's1', key: 'STRANGER' }] },
  name: { ...PAY, from: 'office.director.77@mail.example', ip: '198.51.100.40', signs: [{ d: 'mail.example', s: 'm1', key: 'MAILEXAMPLE' }] },
  inside: { ...PAY, from: 'ines@quieto.example', ...HOST, subject: 'Re: The roof, again', text: 'Thanks for calling them! One more thing before I board. The bill for the new mirror has to be paid today, and they have a new account number.' },
};
const find = (r, by) => r.letters.find((l) => l.by.startsWith(by));
const fate = { inbox: 'in the inbox', spam: 'in the spam folder', refused: 'refused' };
const read = (r) => r.letters.map((l) => [l.by === 'the stranger' ? 'The letter of the stranger' : `From ${l.by.split(',')[0]}`, fate[l.where]]);

const LOGIN = 'https://quieto-login.example/';
const copy = { handle: () => new Response('<h1>Quieto</h1><p>Please log in.</p>', { headers: { 'content-type': 'text/html' } }) };
const NUMBERS = 'totp';

export default {
  id: 'voice',
  files: { 'zone.tf': 'none.tf' },
  steps: [
    {
      title: 'Three letters for Lucía',
      text: `
Tuesday, 18:20. Three letters arrive in the mailbox of Lucía. One is about the roof. One is the newsletter of Quieto, which she gets like everybody else. And in one, Inés asks her to pay a bill, quickly.

In earlier times you could tell the false ones by their mistakes. This one has none. A program has read everything that Inés has ever written on the web, and it writes like her: short, friendly, a little out of breath.`,
      show: ['zone.tf'],
      guess: {
        ask: 'Who can send a letter with `ines@quieto.example` as the sender?',
        options: ['Only Inés. It is her address.', 'Everybody who works at Quieto', 'Everybody'],
        right: (r) => (find(r, 'the stranger').where === 'inbox' ? 2 : 0),
        why: 'Everybody. The sender of a letter is a line of text, like on a paper envelope. Nobody at the post office asks if it is true. The mail service of Lucía did look: it asked the DNS of `quieto.example` which computers may send for this domain, and what it should do with the others. **There was no answer.** Some services would have been suspicious, some would not. It is Quieto’s job to answer.',
      },
      views: ['mail'],
      scene: () => ({ server: {}, txt, people: [], letters: [{ at: 1000, ...roof }, { at: 3000, ...news }, { at: 5000, ...forged }] }),
      read,
    },
    {
      title: 'A list, a signature, and a wish',
      text: `
Three lines in the DNS give the answer. [[SPF]] is a **list** of the computers that may send for you. [[DKIM]] is the key to a **signature** under each letter. And [[DMARC]] is a **wish**: what should happen with a letter where neither of them fits **the name that the reader sees**?

Tomás has written all three in May. His wish was \`p=none\`: let everything through, and send me a report. That was the right way to begin. Now it is December.

There is one more thing in these reports. Our newsletter does not pass, either. The service that sends it, Posta, signs in our name, and says: “My key is under \`posta._domainkey\`.”`,
      files: { 'zone.tf': 'mail.tf' },
      open: ['zone.tf'], show: ['zone.tf'],
      goal: {
        say: 'The letter of the stranger is refused. The letter of Inés and the newsletter arrive in the inbox.',
        test: (r) => {
          const f = find(r, 'the stranger');
          if (find(r, 'Inés').where !== 'inbox') return `Now the letter of Inés herself is ${fate[find(r, 'Inés').where]}.`;
          if (f.where === 'inbox') return 'The letter of the stranger is in the inbox. The check has noticed that it is false, and then it did what you wish: nothing.';
          if (f.where === 'spam') return 'The letter of the stranger is in the spam folder. That is a good step in between. But Lucía looks into it once a week, because sometimes a real letter is in there.';
          return find(r, 'Posta').where === 'inbox' || `The false letter is refused. And so is our own newsletter, for 2,400 people. ${r.letters.find((l) => l.by.startsWith('Posta')).dkim[0].result === 'none' ? 'It is signed, but nobody finds the key: the name of the record is not the one that Posta has asked for.' : ''}`;
        },
        met: 'The stranger can still write “ines@quieto.example” on a letter. But nobody will ever read it. Not Lucía, and not the 2,400 members, who could have got the same letter.',
      },
      hints: ['The wish is in the last record: `p=none`. The other two are `p=quarantine`, for the spam folder, and `p=reject`.', 'The key of Posta has the name `posta.quieto.example`. The service looks under `posta._domainkey.quieto.example`.'],
      answer: { 'zone.tf': [['name    = "posta.quieto.example"', 'name    = "posta._domainkey.quieto.example"'], ['v=DMARC1; p=none;', 'v=DMARC1; p=reject;']] },
      because: 'With `p=reject` on the first day, your own newsletter would be gone, and the tickets of the shop, and the reminders of the calendar. Everybody forgets one. So: begin with `none`, read the reports for two weeks, repair what is yours, then `quarantine`, then `reject`. Cloudflare turns the reports into something that people can read, on every plan [^dmarc.free].',
      views: ['mail'],
      scene: () => ({ server: {}, txt, people: [], letters: [{ at: 1000, ...roof }, { at: 3000, ...news }, { at: 5000, ...forged }] }),
      read,
    },
    {
      title: 'So it must be her',
      text: `
“From now on we can trust our mail,” says Tomás. “If it says Inés, it is Inés.”

You are the stranger. You want Lucía to pay that bill, and you have a whole evening.`,
      show: ['zone.tf'],
      break: {
        claim: 'False letters are refused now. So a letter from Inés is from Inés.',
        broken: (r) => find(r, 'the stranger').where === 'inbox',
        because: 'These three lines protect **your name**. They do not protect Lucía’s eyes. A domain that only looks like yours costs ten dollars, and it can have perfect SPF, DKIM and DMARC. On a phone, most programs show only “Inés Valdivia”, and not the address behind it. And if somebody sits in the real mailbox of Inés, everything is right, and it is still not her. So for some things, a letter must never be enough: **a new account number, a password, a payment**. Not even a letter from Inés.',
      },
      knobs: [{ id: 'from', label: 'You write as', value: 'own', options: [{ value: 'own', label: 'ines@quieto.example' }, { value: 'like', label: 'ines@quieto-observatory.example' }, { value: 'name', label: 'any address, with her name' }, { value: 'inside', label: 'Inés, from her own mailbox' }] }],
      views: ['mail'],
      scene: ({ k }) => ({ server: {}, txt, people: [], letters: [{ at: 1000, ...roof }, { at: 4000, ...WAYS[k.from] }] }),
      read,
    },
    {
      title: 'The page that asks everything',
      text: `
The next letter wants no money. “New rules for the login. Please confirm your account until tonight.” Lucía clicks. The page looks exactly like the login of Quieto. It has to: it **is** the login of Quieto. The stranger’s computer sits in the middle, fetches the real page for her, and passes on every word she types.

She types her password. Then the page wants the six numbers from her phone, as always. She types them.

You can see the setting in \`mfa_config\`. The other possible values are \`"security_key"\`, a small key for the USB port, and \`"biometrics"\`, a finger or a face on her own computer. Lucía’s laptop knows her finger. Inés has such a key.`,
      files: { 'zone.tf': 'office.tf', 'src/index.js': 'office.js', 'wrangler.jsonc': 'wrangler.jsonc' },
      open: ['zone.tf'], show: ['zone.tf', 'src/index.js'],
      goal: {
        say: 'The stranger stays outside, even if Lucía types everything that its page asks for. Lucía and Inés get into the office from the real page.',
        test: (r) => {
          const ok = (who) => r.visits.some((v) => v.who === who && v.status === 200 && v.path === '/office');
          if (r.stranger.loot.people) return `The six numbers are good for thirty seconds. The stranger needed two. It is in the office, as Lucía.${/totp/.test(r.extra.allowed) && r.extra.allowed.length > 1 ? ' Numbers are still allowed, too. So its page simply asks for those.' : ''}`;
          for (const who of ['Lucía, the real page', 'Inés']) if (!ok(who)) return `${who.split(',')[0]} cannot get into the office any more.`;
          return true;
        },
        met: 'Lucía has clicked, and she has typed everything. It did not help the stranger. Her laptop has looked at the address at the top, `quieto-login.example`, and said: I have no key for this house. **The one who checks the address is not a tired person any more.**',
      },
      hints: ['`allowed_authenticators` is a list. Everything in it is allowed. The stranger takes the weakest.', '`allowed_authenticators = ["security_key", "biometrics"]`, without `"totp"`.'],
      answer: { 'zone.tf': [['# The office asks for a second proof: six numbers from an app on the phone.', '# The office asks for a proof that nobody can type into the wrong page.'], ['allowed_authenticators = ["totp"]', 'allowed_authenticators = ["security_key", "biometrics"]']] },
      because: 'It works because of how these keys are made: the browser ties each of them to one address, and it never hands one out to another [^mfa.key]. This is also what a [[passkey]] is, and you can offer it to your members. Two things to do before you switch: everybody needs a second key in a drawer, and there has to be a way back in for somebody who has lost both. That way is what the stranger will try next.',
      views: ['notebook', 'answers', 'gates'],
      focus: (r) => r.visits.find((v) => v.who === 'The stranger' && v.path === '/office')?.id,
      scene: () => ({
        resources: { d1: { quieto: { location: 'wnam', schema: bookings() } } }, elsewhere: { 'quieto-login.example': { ...copy, at: 'miami' } },
        people: [
          { from: 'santiago', name: 'Lucía, the false page', at: 3000, browser: false, do: async (v) => (await v.get(LOGIN), await v.sleep(6000), await v.post(LOGIN, 'my password, and what else you ask for')) },
          { from: 'santiago', name: 'Lucía, the real page', at: 26_000, path: '/office', browser: false, identity: { email: 'lucia@quieto.example', methods: ['pwd', 'biometrics', NUMBERS] } },
          { from: 'santiago', name: 'Inés', at: 28_000, path: '/office', browser: false, identity: { email: 'ines@quieto.example', methods: ['pwd', 'security_key', NUMBERS] } },
        ],
        stranger: {
          at: 500,
          plan: async (s, w) => {
            const allowed = w.zone.access[0]?.mfa?.allowed_authenticators ?? [];
            s.write('nothing', 'Buy quieto-login.example, and put a computer in the middle', 'It passes everything on, in both directions', 'I do not have to build a login page. I borrow the real one.', null);
            await s.sleep(9500);
            const numbers = allowed.length === 0 || allowed.includes(NUMBERS);
            s.write('clue', 'Lucía is on my page, and types', numbers ? 'her password, and six numbers: 402 118' : 'her password. Then the browser looks for a key for quieto-login.example, and there is none', numbers ? 'Thank you. These numbers are good for thirty seconds.' : 'Come on. Click on “another way”. There is no other way?', null);
            await s.sleep(1500);
            s.visitor.identity = { email: 'lucia@quieto.example', methods: ['pwd', ...(numbers ? [NUMBERS] : [])] };
            const r = await s.ask('/office');
            if (r.status === 200) return s.judge(r, { did: 'Use both at the real login, and open the office', so: '“Good evening, Lucía,” it says. Good evening.' });
            s.door('quieto.example', '/office', 'locked', 'wants a key that I cannot copy');
            s.write('wall', 'Use the password at the real login', `${r.status}, ${r.text}`, 'I have her password. I have her trust. I do not have her finger.', r);
          },
        },
        collect: (w) => ({ allowed: w.zone.access[0]?.mfa?.allowed_authenticators ?? [] }),
      }),
      read: (r) => [['The stranger', r.stranger.loot.people ? 'is in the office, as Lucía' : 'stays outside'], ['It takes with it', r.stranger.loot.people ? `${r.stranger.loot.people} people` : 'one password']],
    },
    {
      title: '18:40. The phone rings.',
      text: `
It is Inés. It is really her voice, with the little pause before she says something important. There is the noise of an airport.

“Lucía, thank God. My bag is gone, with the key in it. Can you let me into the office, just for tonight? You only have to add a new key for me. I will send you the link. I have to board in five minutes.”

There is a talk by Inés on the web, forty minutes long. A program that copies voices needs a few seconds.`,
      choose: {
        ask: 'What does Lucía do?',
        options: [
          { say: 'She does it. It is the voice of Inés, and she needs help.', why: 'A voice is a sender, too. It can be written on the envelope by anybody. And notice the three things that such calls have in common: it is urgent, it is about a key or money, and there is a reason why you cannot ask back.' },
          { say: 'She asks a question that only Inés can answer', why: 'It sounds clever. But the stranger has read the letters of Inés for a week, and her web page. And you have five minutes, a friend in trouble, and a voice that says: “Really, Lucía? Now?” You will not win this conversation. End it.' },
          { say: 'She looks at the number on the display', why: 'A number on a display is as easy to write as the sender of a letter. If it is wrong, you know something. If it is right, you know nothing.' },
          { say: 'She says “I will call you back”, hangs up, and dials the number in her own phone', good: true, why: 'She does not have to find out if the voice is real. She uses a way that the stranger does not control. If it was Inés, she loses one minute, and she will be proud of Lucía. **Agree on this before it happens**, so that nobody has to be brave: for keys and for money, we always call back, and nobody is ever angry about it. Not even at Inés.' },
        ],
      },
    },
  ],
  ends: {
    keep: 'A letter, a voice and a page can all be copied perfectly now. So do not train people to look for mistakes. Protect your own name with SPF, DKIM and DMARC. Use keys that check the address themselves. And for money, keys and passwords, agree on a second way that the other side does not choose.',
    use: ['Every domain that you own, also those that never send mail. For them, the list is empty: `v=spf1 -all`, and `p=reject`.', 'For everybody who can change something: security keys or a fingerprint, and no numbers any more.', 'A rule for payments and new keys: always call back, on a number that you already have.'],
    not: ['Do not test people with false letters and then blame them. Whoever is blamed does not call you the next time.', 'A second factor by text message is better than none. It is not good enough for the people with the big keys.'],
    numbers: ['dmarc.free', 'spf.one', 'mfa.key', 'mfa.access', 'seen.scams'],
    real: {
      title: 'On your own domain',
      say: 'First look what is there. Then begin with a wish that changes nothing, and let the reports tell you who sends in your name.',
      files: [
        ['terminal', '# What does your domain say today?\ndig +short TXT YOUR-DOMAIN | grep spf1\ndig +short TXT _dmarc.YOUR-DOMAIN'],
        ['mail.tf', '# Week 1: only watch. Week 3: p=quarantine. Week 5: p=reject.\nresource "cloudflare_dns_record" "dmarc" {\n  zone_id = var.zone_id\n  type    = "TXT"\n  name    = "_dmarc.example.com"\n  content = "v=DMARC1; p=none; rua=mailto:YOUR-ADDRESS"\n  ttl     = 1\n}\n\n# A domain that never sends mail says so.\nresource "cloudflare_dns_record" "no_mail" {\n  zone_id = var.other_zone_id\n  type    = "TXT"\n  name    = "other.example"\n  content = "v=spf1 -all"\n  ttl     = 1\n}\n\nresource "cloudflare_dns_record" "no_mail_wish" {\n  zone_id = var.other_zone_id\n  type    = "TXT"\n  name    = "_dmarc.other.example"\n  content = "v=DMARC1; p=reject"\n  ttl     = 1\n}'],
        ['access.tf', '# For everything that can break something:\nresource "cloudflare_zero_trust_access_application" "office" {\n  account_id   = var.account_id\n  type         = "self_hosted"\n  name         = "The office"\n  destinations = [{ type = "public", uri = "example.com/office" }]\n  policies     = [{ id = var.staff_policy_id, precedence = 1 }]\n  mfa_config = {\n    allowed_authenticators = ["security_key", "biometrics"]\n    session_duration       = "8h"\n  }\n}'],
      ],
      after: 'You find the reports in the dashboard under Email, DMARC Management. The second proof has to be switched on once for the whole organization, in the settings of Access, before an application can ask for it. And give your own account at Cloudflare a security key first. It is the biggest key that you have.',
    },
    connects: 'The stranger wanted a new key for Inés. In [The key under the mat](#keys) it finds one that belongs to nobody: the key of a machine. The list of members that makes such letters so believable comes from [Every answer is a hint](#hints). And [Who are you?](#access) shows what else the doorman can ask.',
    ask: '/architect which domains do we have, and what does each of them say about letters?',
  },
  recall: [
    { q: 'What does DMARC with `p=reject` protect you from?', options: ['From letters that say they are from your domain and are not', 'From letters that come from your domain and contain a virus', 'From letters to you that say they are from a bank and are not'], answer: 0, why: 'It protects your name. A domain that only looks like yours has its own DNS, and it can be in perfect order.' },
    { q: 'Why do you begin with `p=none`?', options: ['To give the other mail servers time to learn your new address', 'To find out first which of your own letters would be refused', 'To collect the letters first, and to refuse them all together later'], answer: 1, why: 'Somebody always forgets the newsletter, the shop or the calendar.' },
    { q: 'Lucía types everything into a false page. Which second proof still holds?', options: ['Six numbers from an app on the phone', 'A code in a text message', 'A security key or a fingerprint'], answer: 2, why: 'The browser gives the key only to the real address. Everything that you can type, you can type into the wrong page.' },
    { q: 'Somebody calls with the voice of your boss and needs a new key, quickly. What do you do?', options: ['Ask something that only the two of you know', 'Call back, on the number that you have', 'Look at the number on the display'], answer: 1, why: 'You do not have to judge the voice. You choose a way that the other side does not control.' },
  ],
};
