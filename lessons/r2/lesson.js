import { ms, usd, file, MB, max } from '../kit.js';

const zone = { warm: true };
const picture = file(60 * MB, 'a raw picture of the Carina Nebula');
const seedAll = (w) => { const b = w.runtime.r2Of('sky'); for (const n of ['carina-01.fits', 'carina-02.fits']) b.seed(n, picture, { type: 'image/fits' }); b.seed('poster.jpg', file(4 * MB, 'the poster'), { type: 'image/jpeg' }); };
const base = { zone, resources: { r2: { sky: { location: 'enam' } } } };

export default {
  id: 'r2',
  files: { 'src/index.js': 'worker.js', 'wrangler.jsonc': 'wrangler.jsonc' },
  steps: [
    {
      title: 'A shelf for big things',
      text: `
Every clear night, the telescope makes about four hundred raw pictures of 60 megabytes each. The disk on the mountain is full. A value in [[KV]] can have 25 megabytes at most, and a database is made for facts and not for pictures.

[[R2]] is a place for files. You make a [[bucket]], and put things into it under a name. There is practically no limit to how many.

The telescope uploads a picture, and an hour later two astronomers download it.`,
      show: ['src/index.js', 'wrangler.jsonc'],
      views: ['planet', 'journey', 'logs'],
      scene: () => ({ ...base, people: (d, w) => (seedAll(w), [
        { from: 'santiago', name: 'the telescope', do: (v) => v.fetch('/comet-01.fits', { method: 'PUT', body: file(60 * MB, 'a raw picture of the comet') }) },
        { from: 'berlin', name: 'Greta', at: 20_000, path: '/comet-01.fits', browser: false },
        { from: 'tokyo', name: 'Kenji', at: 20_000, path: '/comet-01.fits', browser: false },
      ]) }),
      read: (r) => r.visits.map((v) => [v.who, ms(v.ms)]),
      after: 'Everybody sees a new file at once, everywhere. R2 does not hand out old copies the way KV does: there is one place that knows. That means that every request travels to this place, wherever it is.',
    },
    {
      title: 'The bill that does not come',
      text: `
Storing data is cheap everywhere. The surprise on most cloud bills is another line: you pay when data **leaves**. It is called [[egress]], and a common price is about 9 cents per gigabyte.

The archive has 40 terabytes. Universities around the world download 200 terabytes a month.`,
      show: null,
      guess: {
        ask: 'With R2, what do the downloads cost?',
        options: ['About $18,000 a month', 'About $1,800 a month', 'Almost nothing'],
        right: 2,
        why: () => 'R2 does not charge for data that leaves [^r2.price.egress]. You pay for the space, and a little for each request. At 9 cents per gigabyte, the same downloads would cost up to $18,000. **Every month.**',
      },
      knobs: [
        { id: 'tb', label: 'Stored', values: [0.01, 1, 10, 40, 200], value: 40, unit: 'TB', still: true },
        { id: 'out', label: 'Downloaded a month', values: [1, 10, 50, 200, 1000], value: 200, unit: 'TB', still: true },
      ],
      views: ['bill'],
      scene: ({ k }) => ({ ...base, people: (d, w) => (seedAll(w), Array.from({ length: 5 }, (_, i) => ({ from: 'berlin', at: i * 9000, path: '/carina-01.fits', browser: false }))), stored: { r2: k.tb * 1000 }, month: { visits: (k.out * 1e12) / (60 * MB) }, collect: () => k }),
      read: (r) => [['With R2', usd(r.bill.total)], ['Elsewhere, only the downloads', usd(r.extra.out * 1000 * 0.09)]],
    },
    {
      title: 'There is no such picture',
      text: `
Greta mistypes a name and asks for \`carina-99.fits\`. The Worker does not say “not found”. It breaks, with **error 1101**: the code threw an error and nobody caught it.

When a name does not exist, \`get\` returns \`null\`. And \`null\` has no body. This is one of the most common mistakes in all of programming, and it takes one line to repair.`,
      open: ['src/index.js'],
      show: ['src/index.js'],
      goal: {
        say: 'A missing picture gives a clean answer with [[status code]] 404. The others still work.',
        test: (r) => {
          const good = r.visits.filter((v) => v.path !== '/carina-99.fits');
          const lost = r.visits.find((v) => v.path === '/carina-99.fits');
          if (lost.status >= 500) return `The missing picture still breaks the Worker: ${lost.error?.message}`;
          if (lost.status !== 404) return `The missing picture is answered with status ${lost.status}. It should be 404.`;
          return good.every((v) => v.status === 200 && v.size > 1e6) || 'Now the pictures that exist are missing, too.';
        },
        met: 'Expect that things are not there. A program that says so is worth a lot at three in the morning.',
      },
      hints: ['Check right after `get`: `if (!object) …`', '`return new Response(\'No such picture\', { status: 404 });`'],
      answer: { 'src/index.js': [["    const object = await env.SKY.get(key);\n", "    const object = await env.SKY.get(key);\n    if (!object) return new Response('No such picture', { status: 404 });\n\n"]] },
      views: ['logs', 'journey'],
      scene: () => ({ ...base, people: (d, w) => (seedAll(w), [{ from: 'berlin', name: 'Greta', path: '/carina-99.fits' }, { from: 'tokyo', name: 'Kenji', path: '/carina-01.fits', browser: false }]) }),
      read: (r) => r.visits.map((v) => [v.who, String(v.status)]),
    },
    {
      title: 'The poster everybody wants',
      text: `
Besides the raw pictures there is a poster, four megabytes, and a school in every city opens it. Each time, the Worker fetches it from the bucket on the other side of the ocean.

R2 is one place. The [[cache]] is everywhere. The two belong together. A Worker can have its own cache in front of it: add \`"cache": { "enabled": true }\` to its configuration, and tell the cache in the answer how long it may keep something, with \`cache-control\`.`,
      files: { 'src/index.js': 'again.js', 'wrangler.jsonc': 'wrangler.jsonc' },
      open: ['src/index.js', 'wrangler.jsonc'],
      show: ['src/index.js', 'wrangler.jsonc'],
      goal: {
        say: 'The bucket is asked for the poster once or twice for each part of the world, and not once for each visit.',
        test: (r) => {
          const reads = r.usage['r2.b'] ?? 0;
          if (r.visits.some((v) => v.status !== 200)) return `Somebody got status ${r.visits.find((v) => v.status !== 200).status}.`;
          return reads <= 5 || `The bucket was asked ${reads} times, for ${r.visits.length} visits. ${/HIT|MISS/.test(r.visits.at(-1).cache ?? '') ? '' : r.visits.at(-1).cache === 'BYPASS' ? 'The cache is there, but the answer does not say that it may be kept.' : 'There is no cache in front of the Worker yet.'}`;
        },
        met: 'The bucket keeps the original, the caches keep the copies, and your code only runs when a copy is missing. Every visit still counts as a request to the Worker. What you save is the time, the processor and the questions to the bucket.',
      },
      hints: ['Two changes are needed: one line in each file.', 'In the code: `headers.set(\'cache-control\', \'public, max-age=86400\');`', 'In `wrangler.jsonc`, below `"main"`: `"cache": { "enabled": true },`'],
      answer: {
        'src/index.js': [["    headers.set('etag', object.httpEtag);\n", "    headers.set('etag', object.httpEtag);\n    headers.set('cache-control', 'public, max-age=86400');\n"]],
        'wrangler.jsonc': [['  "main": "src/index.js",\n', '  "main": "src/index.js",\n  "cache": { "enabled": true },\n']],
      },
      views: ['planet', 'journey', 'logs'],
      scene: () => ({ ...base, people: (d, w) => (seedAll(w), ['lisbon', 'berlin', 'mumbai', 'tokyo', 'sydney'].flatMap((from, c) => Array.from({ length: 6 }, (_, i) => ({ from, at: i * 3000 + c * 400, path: '/poster.jpg', browser: false })))) }),
      read: (r) => [['Visits', String(r.visits.length)], ['Asked the bucket', String(r.usage['r2.b'] ?? 0)], ['Slowest', ms(max(r.visits.map((v) => v.ms)))]],
    },
    {
      title: 'Who may put things there?',
      text: `
Look again at the first Worker in this lesson. Anybody who sends a \`PUT\` can write into the bucket: the telescope, and also every stranger who finds the address. Buckets that are open by mistake have caused some of the largest data leaks there are.`,
      files: { 'src/index.js': 'worker.js' },
      show: ['src/index.js'],
      choose: {
        ask: 'How should the telescope upload its pictures?',
        options: [
          { say: 'Keep the address secret.', why: 'Addresses end up in logs, in emails and in search engines. A secret address is not a lock.' },
          { say: 'The Worker checks a [[secret]] in a header before it writes.', good: true, why: 'Simple and good. The secret is kept by Cloudflare with `wrangler secret put`, and never in the code.' },
          { say: 'The Worker gives out an address with a signature that is valid for some minutes.', good: true, why: 'Called a presigned URL. The file then goes straight into the bucket, and does not pass through the Worker. That is best for very large files.' },
          { say: 'Make the bucket public. The pictures are public anyway.', why: 'A public bucket lets everybody **read**, not write. That is fine for the poster. It does not answer the question.' },
        ],
      },
    },
  ],
  ends: {
    keep: 'R2 keeps files of up to 5 terabytes (above 5 gigabytes, you send them in parts), and it costs nothing to send them out. A new file is visible at once. It lives in **one** place, so put a cache in front of whatever many people want.',
    use: ['Photos, videos, backups, exports, raw data, files that visitors upload.', 'Large data that others download. This is where the difference to other clouds is greatest.'],
    not: ['Small settings that every request needs. [[KV]] is faster.', 'Things that you want to search or sort. Keep the facts in [[D1]] and only the file in R2.'],
    numbers: ['r2.price.storage', 'r2.price.a', 'r2.price.b', 'r2.price.egress'],
    real: {
      title: 'On your own account',
      say: 'R2 speaks the same language as Amazon’s S3, so most tools for S3 work with it.',
      files: [['terminal', 'npx wrangler r2 bucket create sky\nnpx wrangler r2 object put sky/poster.jpg --file poster.jpg --remote']],
      after: 'If your files are at another provider now, [Super Slurper and Sippy](https://developers.cloudflare.com/r2/data-migration/) can bring them over, all at once or whenever somebody asks for one.',
    },
    connects: 'Now there are thousands of pictures, and somebody asks: which of them show the Carina Nebula, on a night without wind? A shelf cannot answer that. A database can.',
    ask: '/architect We pay a lot for egress from S3. Here are our numbers. What would R2 cost, and how would we move without downtime?',
  },
  recall: [
    { q: 'What do you pay for when somebody downloads a 60 MB file from R2?', options: ['60 MB of outgoing data', 'One read operation', 'Nothing at all'], answer: 1, why: 'One class B operation. A million of them cost 36 cents.' },
    { q: 'Why put a cache in front of R2, if sending data out is free?', options: ['Because the bucket is in one place, and the visitors are everywhere', 'Because R2 may lose a file, and the cache still has a second copy', 'Because files from a bucket cannot be opened by a browser directly'], answer: 0, why: 'It is about distance, and a little about the price of the reads.' },
  ],
};
