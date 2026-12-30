// The museum of errors. Every exhibit can be caused on purpose, and repaired.
//
//   sees     what stands on the screen
//   short    one line for the wall
//   breaks   where the chain breaks: at a station (you, dns, edge, worker, server) or on
//            the way to it ("road" is the way from Cloudflare to the server)
//   was, now the setting or the code before and after. Where the file name is zone.tf,
//            wrangler.jsonc or worker.js, the simulator runs exactly this text.
//   scene    what happens, with `fixed` or without
//   is       how a test can tell that it is this error and no other

import { oneEach, ms, count, max, num, Response, file, KB } from '../../lessons/kit.js';

const IP = '203.0.113.7';
const at = (more = {}) => ({ type: 'A', name: '@', content: IP, proxied: true, ttl: 1, ...more });
const SIX = ['santiago', 'newyork', 'lisbon', 'lagos', 'mumbai', 'tokyo'];
const NAMES = ['Ana', 'Omar', 'Rui', 'Ada', 'Priya', 'Kenji'];
const six = (path = '/', gap = 300) => oneEach(SIX, { path, browser: false }, gap).map((p, i) => ({ ...p, name: NAMES[i] }));
const home = () => new Response('<h1>Quieto Observatory</h1>', { headers: { 'content-type': 'text/html' } });
const ok = (r) => count(r.visits, (v) => !v.failed && v.status < 400);
const saw = (r) => ['People who saw the page', `${ok(r)} of ${r.visits.length}`];
const longest = (r) => ['Longest wait', ms(max(r.visits.map((v) => v.ms)))];
const code = (n) => (v) => v.error?.code === n;
const config = (more = {}) => JSON.stringify({ name: 'quieto', main: 'worker.js', compatibility_date: '2026-12-01', ...more }, null, 2);

const RECORD = `resource "cloudflare_dns_record" "site" {
  zone_id = var.zone_id
  type    = "A"
  name    = "quieto.example"
  content = "${IP}"
  proxied = true
  ttl     = 1
}
`;
const WWW = `
resource "cloudflare_dns_record" "www" {
  zone_id = var.zone_id
  type    = "CNAME"
  name    = "www.quieto.example"
  content = "quieto.example"
  proxied = true
  ttl     = 1
}
`;
const ssl = (mode) => `resource "cloudflare_zone_setting" "ssl" {
  zone_id    = var.zone_id
  setting_id = "ssl"
  value      = "${mode}"
}
`;
const shop = (target) => `resource "cloudflare_dns_record" "shop" {
  zone_id = var.zone_id
  type    = "CNAME"
  name    = "shop.quieto.example"
  content = "${target}"
  proxied = true
  ttl     = 1
}
`;
const limit = (say, expression, n) => `resource "cloudflare_ruleset" "limits" {
  zone_id = var.zone_id
  name    = "How often is fair"
  kind    = "zone"
  phase   = "http_ratelimit"

  rules = [{
    description = "${say}"
    expression  = "${expression}"
    action      = "block"
    ratelimit = {
      characteristics     = ["cf.colo.id", "ip.src"]
      period              = 10
      requests_per_period = ${n}
      mitigation_timeout  = 10
    }
  }]
}
`;
const guard = (expression) => `resource "cloudflare_ruleset" "door" {
  zone_id = var.zone_id
  name    = "Who may come in"
  kind    = "zone"
  phase   = "http_request_firewall_custom"

  rules = [{
    description = "Robots that look for WordPress"
    expression  = "${expression}"
    action      = "block"
  }]
}
`;
const keep = (expression) => `resource "cloudflare_ruleset" "cache" {
  zone_id = var.zone_id
  name    = "What may be kept"
  kind    = "zone"
  phase   = "http_request_cache_settings"

  rules = [{
    description = "Keep the pages for an hour"
    expression  = "${expression}"
    action      = "set_cache_settings"
    action_parameters = {
      cache    = true
      edge_ttl = { mode = "override_origin", default = 3600 }
    }
  }]
}
`;

export const errors = [
  {
    id: 'loop', code: 'ERR_TOO_MANY_REDIRECTS', name: 'Going in circles', sees: 'quieto.example redirected you too many times.',
    short: 'Everybody sends you somewhere else, and it is always the same place.',
    breaks: 'road', chain: ['you', 'edge', 'server'],
    means: 'Your browser asks with `https`. Cloudflare passes the question on without encryption, because the mode is **Flexible**. The server insists on `https` and sends the visitor back. The visitor is already there. After about twenty rounds, the browser gives up.',
    was: ['zone.tf', ssl('flexible')], now: ['zone.tf', ssl('strict')],
    find: [['Follow the redirects and look if an address repeats itself.', 'curl -sIL --max-redirs 3 https://quieto.example | grep -iE "^(HTTP|location)"']],
    repair: 'Set the mode to **Full (strict)**. The server needs a certificate for that, and one from Cloudflare is free. Do not repair it by removing the redirect on the server: then the loop is gone, and half of the way stays open for everybody to read.',
    never: 'Never use Flexible for a server that you can change.',
    lesson: 'tls', docs: '/ssl/troubleshooting/too-many-redirects/', views: ['journey', 'logs', 'planet'],
    scene: () => ({ server: { https: true, cert: 'origin-ca', forceHttps: true, handle: home }, people: six() }),
    read: (r) => [saw(r), ['Rounds until the browser gave up', String(max(r.visits.map((v) => v.redirects ?? 0)))]],
    is: (v) => v.failed === 'ERR_TOO_MANY_REDIRECTS',
  },
  {
    id: 'name', code: 'NXDOMAIN', name: 'There is no such name', sees: 'This site can’t be reached. DNS_PROBE_FINISHED_NXDOMAIN',
    short: 'The phone book has no entry. Nobody was even called.',
    breaks: 'dns', chain: ['you', 'dns', 'edge', 'server'],
    means: 'Before a browser can call, it looks for the number. The answer was: **I do not know this name.** Neither Cloudflare nor your server has heard of the visit, so there is nothing in their logs. Here it is the `www` that was forgotten.',
    was: ['zone.tf', RECORD], now: ['zone.tf', RECORD + WWW],
    find: [['Ask the phone book yourself.', 'dig www.quieto.example +short'], ['And ask Cloudflare’s own server, which has no old memory.', 'dig www.quieto.example @ada.ns.cloudflare.com +short']],
    repair: 'Add the record. Then be patient with those who asked too early: “there is no such name” is an answer as well, and phone books remember it, for up to 30 minutes [^dns.negative].',
    never: 'Create the record **before** you tell anybody the name. Also before you try it yourself, because you are the first who will remember the wrong answer.',
    lesson: 'dns', docs: '/dns/troubleshooting/dns-probe-finished-nxdomain/', views: ['answers', 'journey', 'planet'],
    scene: (fixed, now) => ({
      server: { handle: home }, home: 'santiago',
      people: fixed ? [{ from: 'tokyo', name: 'Kenji, early', at: 0, path: 'https://www.quieto.example/' }, { from: 'tokyo', name: 'Kenji, again', at: 60_000, path: 'https://www.quieto.example/' }, ...six('https://www.quieto.example/').slice(0, 5).map((p) => ({ ...p, at: 40_000 + p.at }))] : six('https://www.quieto.example/'),
      during: fixed ? [{ at: 20_000, do: (w) => w.apply(now) }] : [], starts: 'was',
    }),
    read: (r) => [saw(r)],
    after: (fixed) => fixed && 'The record exists from the twentieth second on. Everybody who asks for the first time gets the page. Kenji asked too early, and his phone book in Tokyo still remembers the “no”.',
    is: (v) => v.failed === 'ERR_NAME_NOT_RESOLVED',
  },
  {
    id: '520', code: '520', name: 'An answer that is not one', sees: 'Web server is returning an unknown error',
    short: 'Your server picked up, and hung up without a word.',
    breaks: 'server', chain: ['you', 'edge', 'server'],
    means: 'The connection was made and the question was sent. Then the server closed it, or sent something that is not HTTP. Mostly a program died in the middle of the work. Sometimes a firewall or a security plugin on the server cuts off Cloudflare, because so many visits come from the same few addresses.',
    was: ['/var/log/nginx/error.log', `2026/03/02 03:11:07 [alert] 812#812: worker process 944
  exited on signal 11 (core dumped)
2026/03/02 03:11:08 [alert] 812#812: worker process 947
  exited on signal 11 (core dumped)
`], now: ['/var/log/nginx/error.log', `2026/03/02 03:40:15 [notice] 1201#1201: start worker processes
2026/03/02 03:40:15 [notice] 1201#1201: start worker process 1202
`],
    find: [['Ask your server directly, past Cloudflare. It says “empty reply” there, too.', `curl -svo /dev/null https://quieto.example --connect-to ::${IP}`], ['Then read what your server wrote down in that minute.', 'sudo tail -50 /var/log/nginx/error.log']],
    repair: 'The reason is in the logs of your server, not at Cloudflare. If nothing is there, look at the size of the headers: more than 128 KB, mostly because of far too many cookies, looks the same from outside.',
    never: 'Let something start a dead program again, such as systemd, and count how often it has to.',
    cousins: '**502** and **504** without Cloudflare’s name on the page come from your own server: it is alive, and something behind it is not.',
    docs: '/support/troubleshooting/http-status-codes/cloudflare-5xx-errors/error-520/', views: ['journey', 'planet', 'logs'],
    scene: (fixed) => ({ server: { handle: home, empty: !fixed }, people: six() }),
    read: (r) => [saw(r), longest(r)],
    is: code(520),
  },
  {
    id: '521', code: '521', name: 'Nobody is at the desk', sees: 'Web server is down',
    short: 'The computer is there. The program that should answer is not.',
    breaks: 'server', chain: ['you', 'edge', 'server'],
    means: 'The server said **no**, and it said so at once. Somebody is at home, but nobody listens at this door. The program has stopped, or it listens at door 80 while Cloudflare knocks at 443. Or a firewall on the server sends Cloudflare away. Then it works when you ask the server directly.',
    was: ['on the server', `$ systemctl is-active nginx
failed

$ sudo ss -ltn 'sport = :443'
State  Recv-Q  Send-Q  Local Address:Port
`], now: ['on the server', `$ sudo systemctl enable --now nginx

$ sudo ss -ltn 'sport = :443'
State   Recv-Q  Send-Q  Local Address:Port
LISTEN  0       511     0.0.0.0:443
`],
    find: [['Is anybody listening at door 443?', 'sudo ss -ltnp "sport = :443"'], ['Why did it stop?', 'sudo journalctl -u nginx -n 50']],
    repair: 'Start the program, and let it start by itself after the next restart: that is the word `enable`. If it listens only at port 80, give it a certificate. Do not switch Cloudflare to Flexible to make the error go away.',
    never: 'A health check tells you before your visitors do. And a cache that may show old pages while the server is away shows them instead of this error.',
    cousins: '**522** is the quiet sister. There, nobody even says no.',
    lesson: 'failover', docs: '/support/troubleshooting/http-status-codes/cloudflare-5xx-errors/error-521/', views: ['journey', 'planet', 'logs'],
    scene: (fixed) => ({ server: { handle: home, up: fixed }, people: six() }),
    read: (r) => [saw(r), longest(r)],
    is: code(521),
  },
  {
    id: '522', code: '522', name: 'Nobody picks up', sees: 'Connection timed out',
    short: 'Cloudflare calls, and it rings, and it rings.',
    breaks: 'road', chain: ['you', 'edge', 'server'],
    means: 'Not even a no. Cloudflare knocked for 19 seconds [^error.522] and heard nothing. Mostly a firewall throws the knocking away. It can also be the wrong address in the DNS, a computer that is switched off, or one that is so busy that it takes no more calls.',
    was: ['on the server', `$ sudo ufw status
Status: active

To                         Action      From
--                         ------      ----
22/tcp                     ALLOW       198.51.100.4
`], now: ['on the server', `$ for ip in $(curl -s https://www.cloudflare.com/ips-v4); do
    sudo ufw allow from $ip to any port 443 proto tcp
  done

$ sudo ufw status
443/tcp                    ALLOW       173.245.48.0/20
443/tcp                    ALLOW       103.21.244.0/22
443/tcp                    ALLOW       104.16.0.0/13
...
`],
    find: [['Knock yourself, from a computer that is not in your network. If it answers you and not Cloudflare, a firewall lets only some people in.', `curl -svo /dev/null --max-time 20 https://quieto.example --connect-to ::${IP}`], ['Ask **on the server** which address it has, and compare it with the one in the DNS. Has it moved?', 'curl -s https://ifconfig.me']],
    repair: 'Let Cloudflare’s addresses in, and only those. The list is public and it seldom changes. Better still, use a tunnel. Then no door has to be open.',
    never: 'With a tunnel, this error does not exist: the server calls Cloudflare, not the other way around.',
    cousins: '**521**: somebody says no. **523**: there is no road to this address at all. **524**: the call was answered, and then came nothing.',
    lesson: 'tunnel', docs: '/support/troubleshooting/http-status-codes/cloudflare-5xx-errors/error-522/', views: ['journey', 'planet', 'logs'],
    scene: (fixed) => ({ server: { handle: home, firewall: fixed ? 'open' : 'closed' }, people: six() }),
    read: (r) => [saw(r), longest(r)],
    is: code(522),
  },
  {
    id: '524', code: '524', name: '“One moment, please”', sees: 'A timeout occurred',
    short: 'Your server took the call, and then it thought for too long.',
    breaks: 'server', chain: ['you', 'edge', 'server'],
    means: 'The connection stands and the server is working. But the first word of the answer did not come within 125 seconds [^error.524]. The server does not know that nobody is waiting any more, and goes on.',
    was: ['server.js, on the server', `app.post('/report', async (req, res) => {
  const report = await makeReport(req.body); // three minutes
  res.send(report);
});
`], now: ['server.js, on the server', `app.post('/report', async (req, res) => {
  const id = jobs.start(() => makeReport(req.body));
  res.status(202).location(\`/report/\${id}\`).send({ id });
});

app.get('/report/:id', (req, res) => {
  const job = jobs.get(req.params.id);
  if (!job.done) return res.status(202).send({ done: false });
  res.send(job.result);
});
`],
    find: [['Ask your server directly, and measure.', `curl -s -o /dev/null -w "%{time_starttransfer} s\\n" https://quieto.example/report --connect-to ::${IP}`]],
    repair: 'Only an Enterprise plan can raise the limit, and it would not help your visitor. Answer at once with a number, do the work, and let the browser ask again. Nobody looks at a white page for three minutes, not even without an error.',
    never: 'Everything that may take longer than ten seconds becomes a job: a queue, or a workflow.',
    lesson: 'queues', docs: '/support/troubleshooting/http-status-codes/cloudflare-5xx-errors/error-524/', views: ['journey', 'logs', 'planet'],
    scene: (fixed) => {
      const started = new Map();
      return {
        zone: { warm: true, records: [at()] },
        server: {
          ms: (request) => (fixed || request.method === 'GET' ? 30 : 180_000),
          handle: (request, server) => {
            if (!fixed) return new Response('The report');
            const { pathname } = new URL(request.url);
            if (request.method === 'POST') return (started.set('7', server.planet.now), Response.json({ id: 7 }, { status: 202, headers: { 'x-job': '7' } }));
            return server.planet.now - started.get(pathname.split('/')[2]) < 180_000 ? Response.json({ done: false }, { status: 202 }) : new Response('The report');
          },
        },
        people: [{ from: 'lisbon', name: 'Rui', do: async (v) => {
          const r = await v.post('/report', { month: 'February' });
          if (r.status !== 202) return;
          for (let i = 0; i < 8; i++) {
            await v.sleep(30_000);
            if ((await v.get('/report/7', { reload: true })).status === 200) return;
          }
        } }],
      };
    },
    read: (r) => [['Rui got the report', r.visits.some((v) => /The report/.test(v.body ?? '')) ? 'yes' : 'no'], ['Longest wait for one answer', longest(r)[1]], ['Questions', String(r.visits.length)]],
    after: (fixed) => (fixed ? 'The first answer comes at once: “I am working on it, ask for number 7.” The browser asks every 30 seconds, and after three minutes the report is there.' : 'After 125 seconds, Cloudflare gives up. The server works for another 55 seconds on a report that nobody will ever read.'),
    is: code(524), quick: true,
  },
  {
    id: '525', code: '525', name: 'No secret handshake', sees: 'SSL handshake failed',
    short: 'Cloudflare wanted to speak in private. Your server did not know how.',
    breaks: 'road', chain: ['you', 'edge', 'server'],
    means: 'Somebody listens at port 443. But when Cloudflare begins to agree on a secret, no certificate comes back. Here one word is missing in a file: nginx speaks plain HTTP at the door that is meant for HTTPS.',
    was: ['nginx.conf, on the server', `server {
  listen 443;
  server_name quieto.example;
}
`], now: ['nginx.conf, on the server', `server {
  listen 443 ssl;
  server_name quieto.example;

  ssl_certificate     /etc/ssl/quieto.pem;
  ssl_certificate_key /etc/ssl/quieto.key;
}
`],
    find: [['Try the handshake yourself, with the right name.', `openssl s_client -connect ${IP}:443 -servername quieto.example </dev/null`]],
    repair: 'Give the server a certificate for this name. Cloudflare makes one for free, and it is valid for up to 15 years, because only Cloudflare has to believe it. That is also its limit: if you switch the record to “DNS only” one day, every browser shows a warning.',
    never: 'Test the server with the command above after each change of its configuration.',
    cousins: '**526**: there is a certificate, but Cloudflare does not believe it.',
    lesson: 'tls', docs: '/support/troubleshooting/http-status-codes/cloudflare-5xx-errors/error-525/', views: ['journey', 'planet', 'logs'],
    scene: (fixed) => ({ server: { handle: home, cert: fixed ? 'origin-ca' : null }, zone: { ssl: 'full', records: [at()] }, people: six() }),
    read: (r) => [saw(r)],
    is: code(525),
  },
  {
    id: '526', code: '526', name: 'A passport from last year', sees: 'Invalid SSL certificate',
    short: 'There is a certificate. Cloudflare looked at it, and shook its head.',
    breaks: 'road', chain: ['you', 'edge', 'server'],
    means: 'In the mode **Full (strict)**, Cloudflare checks who the server is. The certificate has expired, belongs to another name, or was signed by nobody that Cloudflare knows. It worked for three months, and it stopped tonight without anybody touching anything.',
    was: ['on the server', `$ openssl x509 -in /etc/ssl/quieto.pem -noout -dates -subject
notBefore=Dec  2 00:00:00 2025 GMT
notAfter=Mar  2 00:00:00 2026 GMT
subject=CN = quieto.example
`], now: ['on the server', `$ openssl x509 -in /etc/ssl/quieto.pem -noout -dates -subject
notBefore=Mar  2 04:00:00 2026 GMT
notAfter=Feb 26 04:00:00 2041 GMT
subject=O = CloudFlare, Inc., CN = CloudFlare Origin Certificate
`],
    find: [['Which certificate does the server show, and until when?', `openssl s_client -connect ${IP}:443 -servername quieto.example </dev/null 2>/dev/null | openssl x509 -noout -dates -subject`]],
    repair: 'Renew it. If the pages have to come back in the next minute, **Full** without “strict” is a bandage: encrypted, but nobody checks who is on the other side. Set a reminder to take it off again today.',
    never: 'Use a certificate from Cloudflare for the server (browsers do not know it, so keep the cloud orange), or a tunnel, which needs none.',
    lesson: 'tls', docs: '/support/troubleshooting/http-status-codes/cloudflare-5xx-errors/error-526/', views: ['journey', 'planet', 'logs'],
    scene: (fixed) => ({ server: { handle: home, cert: fixed ? 'origin-ca' : 'expired' }, zone: { ssl: 'strict', records: [at()] }, people: six() }),
    read: (r) => [saw(r)],
    is: code(526),
  },
  {
    id: '502', code: '502', name: 'The wrong room', sees: 'Bad gateway',
    short: 'The tunnel is fine. It leads to an empty room.',
    breaks: 'server', chain: ['you', 'edge', 'tunnel', 'server'],
    means: '`cloudflared` is connected and took the question. It passed it to `localhost:8080`, and nobody was there: the program listens on port 3000 since the last update.',
    was: ['config.yml of cloudflared', `tunnel: quieto
ingress:
  - hostname: quieto.example
    service: http://localhost:8080
  - service: http_status:404
`], now: ['config.yml of cloudflared', `tunnel: quieto
ingress:
  - hostname: quieto.example
    service: http://localhost:3000
  - service: http_status:404
`],
    find: [['On the server: does the program answer here?', 'curl -I http://localhost:8080'], ['What does cloudflared say?', 'sudo journalctl -u cloudflared -n 20']],
    repair: 'Correct the port. If both run in containers, `localhost` is the container of `cloudflared` itself. Use the name of the other container instead, such as `http://web:3000`.',
    never: 'Keep the port in one place, and let both read it from there.',
    cousins: '**1033**: the tunnel itself is gone.',
    lesson: 'tunnel', docs: '/cloudflare-one/networks/connectors/cloudflare-tunnel/troubleshoot-tunnels/common-errors/', views: ['journey', 'planet', 'logs'],
    scene: (fixed) => ({
      server: { name: 'the website', port: 3000, https: false, firewall: 'closed', handle: home },
      zone: { records: [{ type: 'CNAME', name: '@', content: 'quieto.cfargotunnel.com', proxied: true, ttl: 1 }], tunnel: { connected: true, ingress: [{ hostname: 'quieto.example', service: `http://localhost:${fixed ? 3000 : 8080}` }, { service: 'http_status:404' }] } }, people: six(),
    }),
    read: (r) => [saw(r)],
    is: code(502),
  },
  {
    id: '1033', code: '1033', name: 'A tunnel with nobody in it', sees: 'Cloudflare Tunnel error',
    short: 'Your server has stopped calling. Cloudflare cannot call back.',
    breaks: 'tunnel', chain: ['you', 'edge', 'tunnel', 'server'],
    means: 'The name leads to a tunnel, and no `cloudflared` is connected to it. The computer was restarted last night, and somebody had started the program by hand, months ago.',
    was: ['on the server', `$ systemctl is-active cloudflared
inactive
`], now: ['on the server', `$ sudo cloudflared service install "$TUNNEL_TOKEN"

$ systemctl is-active cloudflared
active
`],
    find: [['Is it connected? In the dashboard the tunnel should say HEALTHY.', 'cloudflared tunnel info quieto'], ['If it runs and does not connect, it may not be allowed to call out. It needs port 7844.', 'sudo journalctl -u cloudflared -n 20']],
    repair: 'Start it, and install it as a service, so that it comes back by itself.',
    never: 'Run a second one with the same token on another computer. Then you can restart either of them at any time.',
    lesson: 'tunnel', docs: '/support/troubleshooting/http-status-codes/cloudflare-1xxx-errors/error-1033/', views: ['journey', 'planet', 'logs'],
    scene: (fixed) => ({
      server: { name: 'the website', https: false, firewall: 'closed', handle: home },
      zone: { records: [{ type: 'CNAME', name: '@', content: 'quieto.cfargotunnel.com', proxied: true, ttl: 1 }], tunnel: { connected: fixed } }, people: six(),
    }),
    read: (r) => [saw(r)],
    is: code(1033),
  },
  {
    id: '1016', code: '1016', name: 'The company that moved out', sees: 'Origin DNS error',
    short: 'Your name leads to another name, and that one is gone.',
    breaks: 'road', chain: ['you', 'edge', 'server'],
    means: 'Visitors find Cloudflare. But your record says “look for `quieto-shop.hosting.example`”, and this name does not exist any more. Somebody cancelled the old shop and forgot the sign that points to it.',
    was: ['zone.tf', shop('quieto-shop.hosting.example')], now: ['zone.tf', shop('quieto.new-shop.example')],
    find: [['Does the target exist?', 'dig quieto-shop.hosting.example +short']],
    repair: 'Point the record to the place where the shop lives now, or delete it.',
    never: 'Delete the record **before** you cancel the service. A forgotten record is worse than an error: at some companies, a stranger can take the free name, and then your address shows their pages.',
    cousins: '**530** is the number in your logs. It means “look at the page, there is a number that begins with 1”.',
    lesson: 'dns', docs: '/support/troubleshooting/http-status-codes/cloudflare-1xxx-errors/error-1016/', views: ['journey', 'planet', 'logs'],
    scene: () => ({ server: [{ handle: home }, { name: 'the new shop', ip: '198.51.100.20', at: 'berlin', hostname: 'quieto.new-shop.example', handle: () => new Response('<h1>The shop</h1>') }], people: six('https://shop.quieto.example/') }),
    read: (r) => [saw(r)],
    is: code(1016),
  },
  {
    id: '1015', code: '1015', name: 'You come too often', sees: 'You are being rate limited',
    short: 'A fair limit that counts pictures as visits.',
    breaks: 'edge', chain: ['you', 'edge', 'server'],
    means: 'Your own rule did this. It allows twenty requests in ten seconds, which sounds generous. But one page with 24 pictures is already 25 requests. The page opens, and half of it is missing.',
    was: ['zone.tf', limit('Not too fast', 'http.request.uri.path wildcard \\"/*\\"', 20)], now: ['zone.tf', limit('Password guessers', 'http.request.uri.path eq \\"/login\\"', 5)],
    find: [['In the dashboard, open Security, then Analytics, then Events. The rule that said no is written there, with its name.', null], ['Count what one visit costs. Open the page with the network view of your browser.', null]],
    repair: 'Limit what is expensive or dangerous, and nothing else: the login, the search, the form. Begin with a generous number, look for a day under Events whom it hits, and only then make it smaller.',
    never: 'Whole schools and companies share one address. Think of thirty people whenever you write “per address”.',
    lesson: 'ratelimit', docs: '/support/troubleshooting/http-status-codes/cloudflare-1xxx-errors/error-1015/', views: ['answers', 'gates', 'logs'],
    scene: () => ({
      server: { ms: 8, uplink: 1000, handle: (q) => (/jpg/.test(q.url) ? new Response(file(60 * KB, 'a picture'), { headers: { 'content-type': 'image/jpeg' } }) : home()) },
      people: ['Ana', 'Rui', 'Kenji', 'Greta'].map((name, i) => ({ name, from: ['santiago', 'lisbon', 'tokyo', 'berlin'][i], at: i * 200, do: async (v) => {
        await v.get('/gallery');
        await Promise.all(Array.from({ length: 24 }, async (_, k) => { await v.sleep(k * 40); return v.get(`/small/${k}.jpg`); }));
      } })),
    }),
    tell: (v) => (v.status === 429 ? 'error 1015' : 'fine'),
    read: (r) => [['Requests that were refused', `${count(r.visits, (v) => v.status === 429)} of ${r.visits.length}`]],
    is: (v) => v.status === 429 && /1015/.test(v.body), some: true,
  },
  {
    id: '403', code: '403', name: 'The guard stops the wrong person', sees: 'Sorry, you have been blocked',
    short: 'A rule against robots that also fits your own members.',
    breaks: 'edge', chain: ['you', 'edge', 'server'],
    means: 'A rule of your firewall fits the request. It was written against robots that look for `/wp-login.php`, and it says “everything that contains *login*”. Your members open `/login`.',
    was: ['zone.tf', guard('http.request.uri.path contains \\"login\\"')], now: ['zone.tf', guard('http.request.uri.path eq \\"/wp-login.php\\"')],
    find: [['The page shows a Ray ID. Ask the visitor for it, and look for it in Security, Analytics, Events. It names the rule.', null], ['Send the same request yourself.', 'curl -sI https://quieto.example/login | grep -iE "^(HTTP|cf-ray)"']],
    repair: 'Make the rule narrower. If it is urgent, switch the rule off, repair it in peace, and switch it on again.',
    never: 'Let a new rule ask before it blocks. With the action **Managed Challenge**, people come through and most robots do not, and after a day you see under Events whom it has met. (Only to write it down, the action `log`, is part of the Enterprise plan.)',
    cousins: '**Error 1020, access denied**: another guard of your own has said no, such as API Shield. It stands in the same list of events.',
    lesson: 'rules', docs: '/waf/custom-rules/', views: ['answers', 'gates', 'logs'],
    scene: () => ({ server: { handle: home }, people: [...six('/login', 400), ...['warsaw', 'singapore', 'saopaulo'].map((from, i) => ({ from, name: `robot ${i + 1}`, bot: true, path: '/wp-login.php', at: 200 + i * 700 }))] }),
    tell: (v) => (v.bot ? (v.status === 403 ? 'a robot, stopped' : 'a robot, let in') : v.status === 403 ? 'an error: a member is blocked' : 'a member, let in'),
    read: (r) => [['Members who got in', `${count(r.visits, (v) => !v.bot && v.status === 200)} of 6`], ['Robots stopped', `${count(r.visits, (v) => v.bot && v.status === 403)} of 3`]],
    is: (v) => v.status === 403 && /blocked/.test(v.body), some: true, better: (r) => count(r.visits, (v) => !v.bot && v.status === 200) === 6 && count(r.visits, (v) => v.bot && v.status === 403) === 3,
  },
  {
    id: '1027', code: '1027', name: 'Enough for today', sees: 'This website has been temporarily rate limited',
    short: 'The free plan has an end every day, and today it came early.',
    breaks: 'worker', chain: ['you', 'edge', 'worker'],
    means: 'On the free plan, your Workers answer 100,000 requests a day [^workers.free.requests], and they begin again at midnight, UTC. Here every picture passes through the Worker first, although the Worker has nothing to say about it.',
    was: ['wrangler.jsonc', config({ assets: { directory: './public', binding: 'ASSETS', run_worker_first: true } })], now: ['wrangler.jsonc', config({ assets: { directory: './public', binding: 'ASSETS', run_worker_first: ['/api/*'] } })],
    find: [['In the dashboard: Workers & Pages, your Worker, Metrics. Look at the requests of today, and which addresses they were for.', null]],
    repair: 'Let the finished files be delivered without waking the Worker. They are free, and there is no limit for them. If you still need more, the paid plan costs $5 a month and has no daily end.',
    never: 'Count the requests of one visit, and multiply it by a good day.',
    lesson: 'assets', docs: '/workers/platform/limits/#daily-requests', views: ['answers', 'planet', 'logs'],
    files: { 'worker.js': `export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/api/sky') return Response.json({ tonight: 'clear' });
    return env.ASSETS.fetch(request);
  },
};
` },
    scene: () => ({
      plan: 'free', zone: { today: 99_970 }, assets: { '/index.html': '<h1>Quieto Observatory</h1>', ...Object.fromEntries(Array.from({ length: 8 }, (_, i) => [`/p${i}.jpg`, file(80 * KB, 'a picture')])) },
      people: six('/', 0).map((p, i) => ({ ...p, path: undefined, at: i * 500, do: async (v) => { await v.get('/'); await v.get('/api/sky'); await Promise.all(Array.from({ length: 8 }, (_, k) => v.get(`/p${k}.jpg`))); } })),
    }),
    tell: (v) => (v.error?.code === 1027 ? 'error 1027' : 'fine'),
    read: (r) => [['Requests with an answer', `${count(r.visits, (v) => v.status === 200)} of ${r.visits.length}`], ['Counted by the free plan', num(99_970 + Math.min(30, r.usage['workers.requests'] ?? 0)), 'today']],
    is: code(1027), some: true,
  },
  {
    id: '1101', code: '1101', name: 'The program stumbled', sees: 'Worker threw exception',
    short: 'Your Worker met something it did not expect, and fell over.',
    breaks: 'worker', chain: ['you', 'edge', 'worker'],
    means: 'Your code threw an error, and nobody caught it. It works for you, because you always send a city. Somebody opened the address without one.',
    was: ['worker.js', `const SKY = { lisbon: 'cloudy', tokyo: 'clear' };

export default {
  async fetch(request) {
    const city = new URL(request.url).searchParams.get('city');
    return new Response(\`The sky is \${SKY[city.toLowerCase()]}\`);
  },
};
`], now: ['worker.js', `const SKY = { lisbon: 'cloudy', tokyo: 'clear' };

export default {
  async fetch(request) {
    const city = new URL(request.url).searchParams.get('city') ?? '';
    const sky = SKY[city.toLowerCase()];
    if (!sky) return new Response('Which city? Try ?city=lisbon', { status: 400 });
    return new Response(\`The sky is \${sky}\`);
  },
};
`],
    find: [['Watch your Worker while it fails. The line of the mistake is in there.', 'npx wrangler tail --status error'], ['Try the same address on your own computer.', 'npx wrangler dev']],
    repair: 'Expect less. What comes from outside may be missing, too long, or something else entirely. Say what you need, with a 400 and a sentence. That is an answer, and an error page is not.',
    never: 'Write one test for each thing that may be missing. And turn on the logs before you need them.',
    cousins: '**1102**: the Worker did not fall. It was stopped, because it thought for too long.',
    lesson: 'worker', docs: '/workers/observability/errors/', views: ['logs', 'answers', 'journey'],
    files: { 'wrangler.jsonc': config() },
    scene: () => ({ people: six().map((p, i) => ({ ...p, path: ['/?city=Lisbon', '/?city=Tokyo', '/', '/?city=lisbon', '/?town=Lisbon', '/?city=TOKYO'][i] })) }),
    tell: (v) => (v.status === 200 ? 'the sky' : v.status === 400 ? 'a sentence that helps' : 'error 1101'),
    read: (r) => [['Error pages', String(count(r.visits, (v) => v.status >= 500))], ['Answers', String(count(r.visits, (v) => v.status < 500))]],
    is: code(1101), some: true,
  },
  {
    id: '1102', code: '1102', name: 'It thought for too long', sees: 'Worker exceeded resource limits',
    short: 'Ten milliseconds are a lot, until you compare everything with everything.',
    breaks: 'worker', chain: ['you', 'edge', 'worker'],
    means: 'On the free plan a request may use the processor for 10 milliseconds [^workers.free.cpu]. Waiting does not count, only calculating. This Worker looks for stars that belong together in pairs, and compares each star with all the others: four million comparisons.',
    was: ['worker.js', `const stars = Array.from({ length: 2000 }, (_, i) => (i * 7919) % 100003);

export default {
  async fetch() {
    let twice = 0;
    for (const a of stars) for (const b of stars) if (a + b === 100003) twice++;
    return new Response(\`\${twice} stars have a partner\`);
  },
};
`], now: ['worker.js', `const stars = Array.from({ length: 2000 }, (_, i) => (i * 7919) % 100003);
const known = new Set(stars);

export default {
  async fetch() {
    let twice = 0;
    for (const a of stars) if (known.has(100003 - a)) twice++;
    return new Response(\`\${twice} stars have a partner\`);
  },
};
`],
    find: [['Look at the CPU time of each request in the logs of your Worker.', null], ['Or measure it here, with the profiler.', 'npx wrangler dev   # then press d']],
    repair: 'Mostly there is a better way to calculate it: look things up instead of searching, or do it once and keep the result. If the work is honest work, the paid plan gives you 30 seconds, and up to 5 minutes when you ask for it [^workers.paid.cpu].',
    never: 'Try your code with the largest input that can really come, not with three examples.',
    lesson: 'cpu', docs: '/support/troubleshooting/http-status-codes/cloudflare-1xxx-errors/error-1102/', views: ['logs', 'journey', 'planet'],
    files: { 'wrangler.jsonc': config() },
    scene: () => ({ plan: 'free', people: six() }),
    read: (r) => [saw(r), ['The processor worked', `${(r.usage['workers.cpu'] / r.visits.length).toFixed(1)} ms`, 'for each']],
    is: code(1102),
  },
  {
    id: 'old', code: 'no number', name: 'Nobody sees the new version', sees: 'The page from last week',
    short: 'You changed it. You see it. Your visitors do not.',
    breaks: 'you', chain: ['you', 'edge', 'server'],
    means: 'There is no error, and that is the difficult part. Your server said “keep this for a day”, and **every browser that had been there** did. Cloudflare does it as well, for pictures and scripts, and for pages if a cache rule says so. You can empty Cloudflare’s cache with one button. You cannot empty the browsers of your visitors.',
    was: ['what the server says', `cache-control: public, max-age=86400
`], now: ['what the server says', `for the page:      cache-control: no-cache
for /app.3f9a1c.js: cache-control: public, max-age=31536000, immutable
`],
    find: [['What does the page say about itself, and how old is it?', 'curl -sI https://quieto.example | grep -iE "^(cache-control|age|cf-cache-status)"'], ['Then open the page in a private window. If it is new there, the old one is in your browser.', null]],
    repair: 'For the people who have it already, only waiting helps, or a new address. For next time: a page that may change says `no-cache`, which means “ask first if it is still true”. A file that is kept for long gets a part of its content in the name. When the content changes, the name does as well.',
    never: 'Never let a browser keep something for long if its address stays the same.',
    lesson: 'stale', docs: '/cache/concepts/cache-control/', views: ['answers', 'planet', 'logs'],
    scene: (fixed) => {
      let version = 1;
      const M = 60_000;
      return {
        server: { handle: () => new Response(`<h1>Version ${version}</h1>`, { headers: { 'content-type': 'text/html', etag: `"v${version}"`, 'cache-control': fixed ? 'no-cache' : 'public, max-age=86400' } }) },
        zone: { warm: true, records: [at()] },
        people: six().map((p, i) => ({ ...p, browser: true, path: undefined, at: i * 4000, do: async (v) => { for (const t of [0, 5, 10]) { await v.sleep(t ? 5 * M : 0); await v.get('/'); } } })),
        during: [{ at: 4 * M, do: (w) => { version = 2; w.say('You publish version 2'); } }],
      };
    },
    tell: (v) => /Version (\d)/.exec(v.body ?? '')?.[0].toLowerCase(),
    read: (r) => { const late = r.visits.filter((v) => v.start > 250_000); return [['New version seen, afterwards', `${count(late, (v) => /Version 2/.test(v.body))} of ${late.length} times`]]; },
    is: (v) => v.start > 250_000 && /Version 1/.test(v.body), some: true,
  },
  {
    id: 'stranger', code: 'no number', name: 'Hello, somebody else', sees: '“Welcome back, Ana.” You are Rui.',
    short: 'The worst one. No error, no log, and a letter from a lawyer.',
    breaks: 'edge', chain: ['you', 'edge', 'server'],
    means: 'A rule told Cloudflare to keep **every** page. One of them was made for Ana. The next person who asked for the same address in the same city got her page, with her name and her bookings.',
    was: ['zone.tf', keep('http.request.uri.path wildcard \\"/*\\"')], now: ['zone.tf', keep('http.request.uri.path wildcard \\"/blog/*\\"')],
    find: [['Ask for the private page twice, without being signed in. It should never say HIT.', 'curl -sI https://quieto.example/account | grep -i cf-cache-status']],
    repair: 'First: empty the cache, all of it, now. Then turn the rule around. Do not list what must not be kept. List what may be.',
    never: 'Let private pages say so themselves, with `cache-control: private, no-store`. And write a test that signs in as two people and compares.',
    lesson: 'cache', docs: '/cache/concepts/cache-responses/', views: ['answers', 'logs', 'planet'],
    scene: () => ({
      server: { handle: (q) => new Response(`<h1>Welcome back, ${/name=([^;]+)/.exec(q.headers.get('cookie') ?? '')?.[1] ?? 'stranger'}</h1>`, { headers: { 'content-type': 'text/html' } }) },
      people: [['Ana', 'lisbon'], ['Rui', 'lisbon'], ['Kenji', 'tokyo'], ['Mia', 'tokyo'], ['Omar', 'newyork'], ['Ada', 'newyork']].map(([name, from], i) => ({ name, from, at: i * 900, browser: false, do: async (v) => { v.cookies.set('name', name); await v.get('/account'); } })),
    }),
    tell: (v) => (v.body.includes(v.who) ? 'their own page' : 'an error: the page of somebody else'),
    read: (r) => [['Saw the page of somebody else', `${count(r.visits, (v) => !v.body.includes(v.who))} of ${r.visits.length}`]],
    is: (v) => !v.body.includes(v.who), some: true,
  },
];

export const error = (id) => errors.find((e) => e.id === id);

const X = '/support/troubleshooting/http-status-codes/';
const five = (n) => `${X}cloudflare-5xx-errors/error-${n}/`;
const one = (n) => `${X}cloudflare-1xxx-errors/error-${n}/`;
/** Numbers without an exhibit of their own: what they mean, what to do, and which exhibit is close. */
export const others = [
  { codes: ['500'], name: 'Internal server error', means: 'Your own server met an error and said so. Cloudflare only passes it on. If the page belongs to a Worker, the program has fallen over.', do: 'Read the log of your server for this minute. For a Worker: `npx wrangler tail --status error`.', near: ['1101'], docs: five('500') },
  { codes: ['503'], name: 'Service unavailable', means: 'Your own server is overloaded, or somebody has put it into maintenance. If the page mentions “cloudflare”, the trouble is at Cloudflare.', do: 'Look at the load of the server. Then look at cloudflarestatus.com.', near: ['521', '520'], docs: five('503') },
  { codes: ['504'], name: 'Gateway timeout', means: 'Your server is alive and asked something behind it, such as PHP or a database. That did not answer in time.', do: 'Read the log of your web server. It names the program that it has waited for.', near: ['524', '502'], docs: five('502-504') },
  { codes: ['523'], name: 'Origin is unreachable', means: 'There is no road to this address. Mostly the address in the DNS is old, or a network in between does not know the way.', do: 'Compare the address in the DNS with the one that your server has today. If they are the same, ask your hoster about the route to Cloudflare.', near: ['522'], docs: five('523') },
  { codes: ['530'], name: 'Look for a second number', means: '530 is only the number in your logs. On the page there is another one, which begins with 1, and that one says what is wrong.', do: 'Open the page and read the second number. Mostly it is 1016 or 1033.', near: ['1016', '1033'], docs: five('530') },
  { codes: ['1000'], name: 'DNS points to prohibited IP', means: 'Your record points to an address of Cloudflare instead of your server. Cloudflare would call itself, again and again.', do: 'Put the real address of your server into the record. If the site is at a company that uses Cloudflare too, ask them to add your domain on their side.', near: ['1016'], docs: one('1000') },
  { codes: ['1001', '1002'], name: 'The name leads nowhere', means: 'Cloudflare gets a visit for this name, and does not know the domain, or the name leads to an address that is not allowed.', do: 'Look if the domain is active in your account, and if the record exists.', near: ['1016', 'name'], docs: one('1001') },
  { codes: ['1003'], name: 'Direct IP access not allowed', means: 'Somebody opened an address of Cloudflare as a number, without a name. Behind one address there are many sites, so Cloudflare cannot know which one.', do: 'Use the name. A Worker, too, has to call a name and not a number.', near: ['name'], docs: one('1003') },
  { codes: ['1006', '1007', '1008', '1106'], name: 'Your address is banned', means: 'The owner of the site has blocked your address.', do: 'If it is your site: Security, then Analytics, then Events. Look for the address there, and take it off the list. If not, only the owner can help.', near: ['403'], docs: one('1006') },
  { codes: ['1009'], name: 'Your country is blocked', means: 'The owner of the site has blocked the country of the visitor.', do: 'If it is your site, look at your rules about countries. They often hit travellers and people with a VPN.', near: ['403'], docs: one('1009') },
  { codes: ['1010'], name: 'Your browser looks strange', means: 'The browser integrity check did not like how the program introduces itself. Mostly it is a script and not a person.', do: 'Give your script a `User-Agent` with a name, such as `my-app/1.0`.', near: ['403'], docs: one('1010') },
  { codes: ['1014'], name: 'CNAME cross-user banned', means: 'Your name leads to a name in the account of somebody else at Cloudflare. That is only allowed if they have agreed.', do: 'Ask the other company to add your domain on their side. They need Cloudflare for SaaS for that.', near: ['1016'], docs: one('1014') },
  { codes: ['1020'], name: 'Access denied', means: 'A guard of the site has said no.', do: 'If it is your site: take the Ray ID from the page and look for it in Security, Analytics, Events.', near: ['403'], docs: one('1020') },
  { codes: ['429'], name: 'Too many requests', means: 'A limit was reached. It can be your own rule at Cloudflare, or a limit inside your own program.', do: 'If the page says “You are being rate limited”, it is your rule. If not, look into your program.', near: ['1015'], docs: `${X}4xx-client-error/error-429/` },
  { codes: ['404'], name: 'Not found', means: 'Everything works. Your server or your Worker does not know this address.', do: 'Compare the address with the routes and files that you have. For a Worker with files, look at `assets.directory`.', near: [], docs: `${X}4xx-client-error/error-404/` },
];

/** What fits to a number or to the words on the screen. */
export function look(text) {
  const t = text.trim().toLowerCase().replace(/^(error|http|status|code)[\s:]+/, '');
  if (!t) return { found: errors, others: [] };
  const number = /\b\d{3,4}\b/.exec(t)?.[0];
  if (number) return { number, found: errors.filter((e) => e.code === number), others: others.filter((o) => o.codes.includes(number)) };
  const words = t.match(/[\p{L}\p{N}_’']{2,}/gu) ?? [];
  const score = (s, w) => (s.toLowerCase().includes(w) ? 1 : 0);
  const rank = (list, textOf) => list.map((e) => [words.reduce((n, w) => n + score(textOf(e), w), 0), e]).filter(([n]) => n && n >= words.length * 0.6).sort((a, b) => b[0] - a[0]).map(([, e]) => e);
  return { found: rank(errors, (e) => `${e.code} ${e.name} ${e.sees} ${e.short} ${e.means}`), others: rank(others, (o) => `${o.name} ${o.means}`) };
}

/** For somebody else who runs the server: what is wrong, how to see it, and what is needed. In their words, not in ours. */
const LETTERS = {
  520: ['Cloudflare reaches the server, but the answer is empty or not valid HTTP.', ['What is in the error log of the web server for this time?', 'Does a firewall or a security plugin cut off connections from Cloudflare?', 'Are the response headers larger than 128 KB?']],
  521: ['The server refuses connections from Cloudflare on port 443.', ['Is the web server running, and does it listen on port 443?', 'Does a firewall or fail2ban reject the addresses of Cloudflare?']],
  522: ['Cloudflare gets no answer at all when it opens a connection to the server. It gives up after 19 seconds.', ['Do the firewall and the network let the addresses of Cloudflare through to port 443?', 'Is {ip} still the right address?', 'Is the server overloaded?']],
  524: ['The connection works, but the server needs more than 125 seconds for the first byte of the answer.', ['Which program or database query takes so long?', 'Can it run in the background, so that the page answers at once?']],
  525: ['The TLS handshake between Cloudflare and the server fails.', ['Is TLS switched on for port 443, with a certificate for {domain}?', 'Does the server support SNI and TLS 1.2 or later?']],
  526: ['Cloudflare does not accept the certificate of the server.', ['Has it expired? Is it for {domain}? Is the whole chain sent?', 'Could you renew it, or install a Cloudflare Origin CA certificate that I send you?']],
};
export const letter = (id, { domain, ip }) => {
  const l = LETTERS[id];
  if (!l) return null;
  const fill = (s) => s.replaceAll('{domain}', domain).replaceAll('{ip}', ip);
  return `Hello,

visitors of ${domain} see error ${id} from Cloudflare. ${l[0]}

The server is ${ip}. It began at: (time and time zone)

${l[1].map((q) => `- ${fill(q)}`).join('\n')}

The addresses of Cloudflare: https://www.cloudflare.com/ips/
About this error: https://developers.cloudflare.com${five(id)}

Thank you!`;
};

/** Cause it, or show that it is repaired. Called in the background thread. */
export async function cause({ id, fixed = false }, run) {
  const e = error(id);
  const [name, text] = fixed ? e.now : e.was;
  const mine = ['zone.tf', 'wrangler.jsonc', 'worker.js'].includes(name) ? { [name]: text } : {};
  const { starts, ...scene } = e.scene(fixed, e.now[1]);
  const files = { ...e.files, ...mine, ...(starts === 'was' ? { [e.was[0]]: e.was[1] } : {}) };
  const report = await run({ seed: 5, ...scene, files });
  if (!report.ok) return report;
  const out = { ok: true, report, read: e.read(report), hit: count(report.visits, e.is) };
  const after = e.after?.(fixed);
  if (after) out.after = after;
  if (e.tell) out.tells = Object.fromEntries(report.visits.map((v) => [v.id, e.tell(v)]));
  return out;
}
