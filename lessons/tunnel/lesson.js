import { count, ms, Response } from '../kit.js';

const site = { name: 'the website', port: 8080, ms: 40, https: false, firewall: 'closed', handle: () => new Response('<h1>Quieto Observatory</h1>') };
const camera = { name: 'the camera', port: 3000, ms: 30, https: false, firewall: 'closed', handle: () => new Response('A picture from the dome, just now') };
const through = [{ type: 'CNAME', name: '@', content: 'quieto.cfargotunnel.com', proxied: true, ttl: 1 }];
const people = [['santiago', 'Ana'], ['lisbon', 'Rui'], ['tokyo', 'Kenji'], ['newyork', 'Omar'], ['berlin', 'Greta'], ['sydney', 'Mia']]
  .map(([from, name], i) => ({ from, name, path: '/', at: i * 300, browser: false }));
const knock = (from, at) => ({ from, name: 'a stranger', bot: true, path: 'http://203.0.113.7/', at });

export default {
  id: 'tunnel',
  steps: [
    {
      title: 'Close every door',
      text: `
A server on the internet has an open door, because it waits for others to call. Everybody can find this door. Programs try all four billion addresses of the old internet, and they need less than an hour for it.

Tonight, Inés closes it. The firewall of the server now throws away everything that comes from outside. It does not even let in Cloudflare.`,
      guess: {
        ask: 'Nobody can call the server any more. How can visitors still see the website?',
        options: ['They cannot', 'The server calls Cloudflare, and the visitors come back through that call', 'Cloudflare has a key for the firewall'],
        right: 1,
        why: (r) => `All ${count(r.visits, (v) => !v.bot && v.status === 200)} visitors saw the page, and the strangers who knocked at the number found nothing. A small program on the server, \`cloudflared\`, calls Cloudflare from the inside and never hangs up. **A firewall stops who comes in. It does not stop a conversation that began inside.** That is why your computer at home can visit websites, although nobody can visit your computer.`,
      },
      views: ['planet', 'journey', 'answers'],
      focus: (r) => r.visits.find((v) => v.who === 'Kenji').id,
      scene: () => ({ server: site, zone: { records: through, tunnel: { connected: true } }, people: [...people, knock('singapore', 200), knock('warsaw', 900)] }),
      read: (r) => [['Visitors who saw the page', `${count(r.visits, (v) => !v.bot && v.status === 200)} of 6`], ['Strangers who found a door', String(count(r.visits, (v) => v.bot && v.status))]],
      more: { title: 'What is on this line?', text: 'A [[tunnel]] holds four connections, to two different data centers [^tunnel.connections]. All of them are encrypted, so the program on your server does not need a certificate of its own.' },
    },
    {
      title: 'A second name',
      text: `
On the same computer, there is a second program. It shows a picture from the dome, and it listens on port 3000. A [[port]] is like the number of a room in a building. The website is in room 8080.

People should see the picture at \`camera.quieto.example\`. Two things are missing: a line in the tunnel that says which room belongs to this name, and an entry in the DNS so that the name exists at all.`,
      files: { 'zone.tf': 'zone.tf' },
      open: ['zone.tf'], show: ['zone.tf'],
      goal: {
        say: 'camera.quieto.example shows the picture from the dome, and quieto.example still shows the website.',
        test: (r) => {
          const cam = r.visits.find((v) => v.host === 'camera.quieto.example');
          const web = r.visits.find((v) => v.host === 'quieto.example');
          if (web?.status !== 200 || !/Observatory/.test(web.body)) return `The website is gone. It answers ${web?.failed ?? web?.status}.`;
          if (cam?.failed) return 'The name camera.quieto.example is not in the DNS yet.';
          if (cam.status === 404) return 'The name exists, and the tunnel does not know what to do with it. cloudflared took the last line: 404.';
          return /dome/.test(cam.body) || `At camera.quieto.example you see: “${cam.body.replace(/<[^>]+>/g, '')}”.`;
        },
        met: 'One tunnel, many names. Nobody outside can see that both are in the same building, or that there are rooms such as 8080 and 3000.',
      },
      hints: [
        'In the list, add `{ hostname = "camera.quieto.example", service = "http://localhost:3000" },`. It has to be above the last line, because that one fits everything.',
        'For the DNS, copy the whole block at the end. The new one needs another name in the first line, such as `"camera"`, and `name = "camera.quieto.example"`.',
      ],
      answer: { 'zone.tf': [
        ['      { service = "http_status:404" },', '      { hostname = "camera.quieto.example", service = "http://localhost:3000" },\n      { service = "http_status:404" },'],
        ['  proxied = true\n  ttl     = 1\n}', '  proxied = true\n  ttl     = 1\n}\n\nresource "cloudflare_dns_record" "camera" {\n  zone_id = var.zone_id\n  type    = "CNAME"\n  name    = "camera.quieto.example"\n  content = "${cloudflare_zero_trust_tunnel_cloudflared.mountain.id}.cfargotunnel.com"\n  proxied = true\n  ttl     = 1\n}'],
      ] },
      views: ['answers', 'journey', 'planet'],
      focus: (r) => r.visits.find((v) => v.host === 'camera.quieto.example').id,
      scene: () => ({ server: [site, camera], zone: { tunnel: { connected: true } }, people: [{ from: 'lisbon', name: 'Rui', path: '/', browser: false }, { from: 'berlin', name: 'Greta', path: 'https://camera.quieto.example/', at: 500, browser: false }] }),
      read: (r) => r.visits.map((v) => [v.host, v.failed ? 'no such name' : v.status === 200 ? v.body.replace(/<[^>]+>/g, '') : `error ${v.status}`]),
    },
    {
      title: 'Three o’clock at night',
      text: `
\`cloudflared\` runs on an old laptop next to the server. It holds four connections to Cloudflare, so one of them may break without anybody noticing.

The laptop installs its updates at night. Then it starts again, and that takes four seconds here. In real life it takes four minutes.`,
      show: null,
      break: {
        claim: 'The tunnel has four connections. It never goes down.',
        broken: (r) => r.visits.some((v) => v.status !== 200),
        because: 'Four connections help when a data center of Cloudflare fails, or a cable. All four of them begin in the same laptop. Visitors see **error 1033**: Cloudflare knows the tunnel, and nobody is at the other end. The cure is a second copy of the same program with the same token on another computer. It is called a replica. Turn the switch and look again.',
      },
      knobs: [{ id: 'copies', label: 'cloudflared runs on', value: 1, options: [{ value: 1, label: 'the laptop' }, { value: 2, label: 'the laptop and the server' }] }, { id: 'update', label: 'Tonight', value: false, options: [{ value: false, label: 'nothing happens' }, { value: true, label: 'the laptop restarts' }] }],
      views: ['answers', 'planet', 'journey'],
      scene: ({ k }) => ({
        server: site, files: {}, zone: { records: through, tunnel: { connected: true } },
        people: Array.from({ length: 20 }, (_, i) => ({ ...people[i % 6], at: i * 500 })),
        during: k.update && k.copies === 1 ? [{ at: 3000, do: (w) => w.tunnel(false) }, { at: 7000, do: (w) => w.tunnel(true) }] : k.update ? [{ at: 3000, do: (w) => w.say('The laptop restarts. The other copy carries on') }] : [],
      }),
      read: (r) => [['Visitors who saw the page', `${count(r.visits, (v) => v.status === 200)} of 20`], ['Error 1033', String(count(r.visits, (v) => v.status === 530))]],
    },
    {
      title: 'Is the longer way slower?',
      text: `
With an open door, the data center near the visitor calls the server directly. With a tunnel, the request first goes to a data center near the server, because that is where the tunnel ends. Then it goes down the line.

It sounds like a detour. Look for yourself.`,
      show: null,
      knobs: [{ id: 'way', label: 'The server has', value: 'door', options: [{ value: 'door', label: 'an open door' }, { value: 'tunnel', label: 'a tunnel' }] }],
      views: ['journey', 'planet'],
      focus: (r) => r.visits.find((v) => v.who === 'Kenji').id,
      scene: ({ k }) => ({ server: { ...site, https: true, firewall: k.way === 'door' ? 'open' : 'closed' }, files: {}, zone: k.way === 'door' ? {} : { records: through, tunnel: { connected: true } }, people }),
      read: (r) => r.visits.map((v) => [v.who, ms(v.ms)]),
      after: (r, k) => (k.way === 'door' ? 'The first visitor in each city also waits until Cloudflare and the server have shaken hands. Remember the number for Kenji.' : 'It is not slower. The data center near the server lies almost on the way. And the tunnel is already open, so nobody has to shake hands across the ocean first. For the first visitor in a city, that makes it faster.'),
    },
    {
      title: 'Who needs which door?',
      text: 'The observatory has more things that talk to the world, or should not. For each of them, choose the smallest door that is enough.',
      show: null,
      sort: {
        bins: [['public', 'A name in the tunnel, for everybody'], ['login', 'A name in the tunnel, with a login in front'], ['none', 'No door at all']],
        items: [
          { say: 'The website', best: 'public', why: { public: 'Everybody should see it. With the tunnel, the server itself stays hidden.', login: 'Then the school class needs a password to read about the moon.', none: 'A website that nobody can visit is a diary.' } },
          { say: 'The page that opens and closes the dome', best: 'login', why: { login: 'Inés needs it from home, and nobody else needs it at all. The next lesson builds this login.', public: 'Somebody will find the name. Names in a certificate are public, and there are lists.', none: 'Safe, and Inés drives up the mountain each time it rains.' } },
          { say: 'The database, which only the website on the same computer uses', best: 'none', why: { none: 'They live in the same building and can talk in the corridor. A door that nobody needs is only a risk.', public: 'A database that the whole internet can call is how most of the big data leaks began.', login: 'Better than open. But who would log in there?' } },
          { say: 'The remote maintenance of the computer itself (SSH)', best: 'login', why: { login: 'A tunnel can carry it, and the login stands in front. After that, you can close port 22 for good.', public: 'Thousands of programs try passwords on SSH, every day, on every address.', none: 'Possible, if you like to drive up the mountain.' } },
          { say: 'The measurements of the weather station, for everybody', best: 'public', why: { public: 'They are meant to be shared. Add a rate limit, and it is fine.', login: 'Then a login is needed for something that is not a secret.', none: 'Nobody could use them.' } },
        ],
      },
    },
  ],
  ends: {
    keep: 'A tunnel turns the direction around. Your server calls Cloudflare, and visitors come back through this call. So the server needs no open door, no public number and no certificate. Two copies on two computers, and nobody notices when one of them sleeps.',
    use: ['Every server that is behind Cloudflare anyway.', 'Computers at home, in an office or on a mountain, without a fixed address.', 'Showing somebody what runs on your laptop, for ten minutes.'],
    not: ['Instead of a login. A tunnel hides the server. It does not ask who is coming.', 'Things that only talk to each other inside the same computer.'],
    numbers: ['tunnel.connections'],
    real: {
      title: 'On your own computer, right now',
      say: 'You do not need an account or a domain for this. Install `cloudflared`, start any website on your computer, and give it an address that the whole world can open.',
      files: [['terminal', '# a tiny website from the folder you are in\nnpx serve -l 8080\n\n# in a second terminal\ncloudflared tunnel --url http://localhost:8080\n# → https://some-random-words.trycloudflare.com'], ['zone.tf', '# For good, with a name of your own:\nresource "cloudflare_zero_trust_tunnel_cloudflared" "home" {\n  account_id = var.account_id\n  name       = "home"\n  config_src = "cloudflare"\n}']],
      after: 'Open the address on your phone, with the wifi switched off. The request travels to Cloudflare and back into your room. When you press Ctrl+C, the address is gone.',
    },
    connects: 'The control page of the dome now has a name on the internet, and no lock. Quickly to the next lesson.',
    ask: '/architect I have a small server at home with three programs. Which of them should get a name in a tunnel, and which should stay inside?',
  },
  recall: [
    { q: 'Who opens the connection in a tunnel?', options: ['Cloudflare calls your server', 'Your server calls Cloudflare', 'The visitor calls your server'], answer: 1, why: 'The call comes from inside. That is why the firewall can stay closed for everything from outside.' },
    { q: 'Visitors see error 1033. What has happened?', options: ['The DNS record of the site is missing', 'No cloudflared is connected at the moment', 'The website behind it is too slow'], answer: 1, why: 'Cloudflare knows the tunnel, but nobody is at the other end. A second copy on another computer prevents this.' },
  ],
};
