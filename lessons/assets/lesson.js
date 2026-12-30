import { ms, avg, count, num, usd, file, KB, MB } from '../kit.js';

/** What a build tool leaves behind in the folder "public". */
const site = {
  '/index.html': '<!doctype html><title>Quieto Observatory</title><h1>Tonight: clear sky</h1>',
  '/404.html': '<!doctype html><title>Lost</title><h1>This star is not on our map.</h1>',
  '/style.css': 'body { background: #161A3A; color: white }',
  '/app.js': { body: file(180 * KB, 'app.js') },
  '/dome.jpg': { body: file(1.2 * MB, 'a photo of the dome') },
};
const PAGE = ['/', '/style.css', '/app.js', '/dome.jpg', '/api/tonight'];
const PLACES = ['santiago', 'newyork', 'lisbon', 'mumbai', 'tokyo'];
/** One person opens the page, and the page asks for its parts. */
const open = (from, at, more = []) => ({ from, at, do: async (v) => { await v.get('/'); for (const p of [...PAGE.slice(1), ...more]) await v.get(p); } });
const zone = { warm: true };

export default {
  id: 'assets',
  files: { 'src/index.js': 'worker.js', 'wrangler.jsonc': 'wrangler.jsonc' },
  steps: [
    {
      title: 'One page is many requests',
      text: `
When you open a page, the browser first gets a text, and then finds out what else it needs: styles, scripts, pictures. Each is a [[request]] of its own.

The new page of the observatory has four files and one [[API]]. The Worker knows how to answer the API. For the files, it only says “Not found”.`,
      views: ['logs', 'planet'],
      show: ['src/index.js', 'wrangler.jsonc'],
      scene: () => ({ zone, people: PLACES.slice(0, 2).map((p, i) => open(p, i * 600)) }),
      read: (r) => [['Requests for one visitor', String(r.visits.length / 2)], ['Of these, failed', String(count(r.visits, (v) => v.status === 404) / 2)]],
      after: 'You could teach the Worker to answer for each file. But why start a program to hand over something that never changes?',
    },
    {
      title: 'Give it a folder',
      text: `
A Worker can have a folder with files. Cloudflare stores them when you deploy, keeps a copy in each city where somebody asks for them, and serves them **without starting your code**. They are called [[static asset|static assets]].

Everything lies ready in the folder \`public\`. Tell Wrangler about it, in \`wrangler.jsonc\`:

\`"assets": { "directory": "./public" }\``,
      open: ['wrangler.jsonc'],
      show: ['wrangler.jsonc', 'src/index.js'],
      goal: {
        say: 'All five requests of every visitor work, and only the API starts your code.',
        test: (r) => {
          const bad = r.visits.find((v) => v.status >= 400);
          if (bad) return `\`${bad.path}\` still answers with ${bad.status}.`;
          return r.visits.every((v) => (v.path === '/api/tonight' ? v.by === 'worker' : v.by === 'assets' || v.by === 'browser')) || 'Your code is started for files, too.';
        },
        met: 'Files answer first. Only when no file fits, the Worker is asked.',
      },
      hints: ['Put the line below `"main"`, and do not forget the comma.'],
      answer: { 'wrangler.jsonc': [['  "main": "src/index.js",\n', '  "main": "src/index.js",\n  "assets": { "directory": "./public" },\n']] },
      views: ['planet', 'logs'],
      scene: ({ files }) => ({ zone, assets: site, folder: 'public', people: PLACES.map((p, i) => open(p, i * 300)) }),
      read: (r) => [['Average wait', ms(avg(r.visits.map((v) => v.ms)))], ['Started your code', `${count(r.visits, (v) => v.by === 'worker')} times`], ['Files served', num(r.usage['assets.requests'] ?? 0)]],
    },
    {
      title: 'Free is a word with an effect',
      text: `
Requests for static files are free, and there is no limit [^workers.assets.free]. Requests that start your code are counted.

Suppose the page gets ten million visitors a month. In one version of the site, the Worker answers everything. In the other, the files answer for themselves.`,
      knobs: [
        { id: 'who', label: 'The files come from', value: 'code', options: [{ value: 'code', label: 'your code' }, { value: 'assets', label: 'the folder' }] },
        { id: 'parts', label: 'Files per page', values: [4, 10, 30, 80], value: 30 },
      ],
      show: null,
      views: ['bill'],
      scene: ({ k, files }) => ({
        zone, assets: k.who === 'assets' ? { ...site, ...Object.fromEntries(Array.from({ length: k.parts }, (_, i) => [`/part-${i}.js`, 'x'])) } : undefined,
        files: { ...files, 'wrangler.jsonc': k.who === 'assets' ? files['wrangler.jsonc'] : files['wrangler.jsonc'].replace(/\n.*"assets".*\n/, '\n'), 'src/index.js': k.who === 'assets' ? files['src/index.js'] : "export default { fetch: () => new Response('file') };" },
        people: [{ from: 'lisbon', browser: false, do: async (v) => { for (let i = 0; i < k.parts; i++) await v.get(`/part-${i}.js`); await v.get('/api/tonight'); } }],
        month: 1e7,
      }),
      read: (r, k) => [['Requests a month', num((k.parts + 1) * 1e7)], ['The month costs', usd(r.bill.total)]],
      after: 'The faster way is also the cheaper way. That is not always so on this planet, so enjoy it.',
    },
    {
      title: 'When there is no such file',
      text: `
Somebody mistypes an address. Or your site is an app that draws all of its pages itself, and \`/stars/vega\` was never a file at all.

You choose what happens, with \`not_found_handling\`. Try the three settings, and see what people get at an address that does not exist.`,
      knobs: [{ id: 'mode', label: 'not_found_handling', value: 'none', options: [{ value: 'none', label: 'none' }, { value: '404-page', label: '404-page' }, { value: 'single-page-application', label: 'single-page-application' }] }],
      show: null,
      views: ['logs'],
      scene: ({ k, files }) => ({
        zone, assets: site,
        files: { 'wrangler.jsonc': files['wrangler.jsonc'].replace('"main": "src/index.js",', '').replace('"directory": "./public"', `"directory": "./public", "not_found_handling": "${k.mode}"`) },
        people: [{ from: 'lisbon', path: '/' }, { from: 'lisbon', path: '/stars/vega', at: 400 }],
      }),
      read: (r) => { const v = r.visits.find((x) => x.path === '/stars/vega'); return [['/stars/vega', String(v.status)], ['They read', v.body.replace(/<[^>]+>/g, ' ').trim().replace(/^Lost|^Quieto Observatory/, '').trim()]]; },
      after: (r, k) => ({ none: 'A bare message. Correct, but not friendly.', '404-page': 'Your own page, with the right [[status code]] 404. This is the choice for a site with real pages.', 'single-page-application': 'Every unknown address gets the start page, with status 200. Then the script in it looks at the address and draws the right thing. This is the choice for apps built with React, Vue or similar.' })[k.mode],
    },
    {
      title: 'Pages or Workers?',
      text: `
If you read older instructions, you will meet **Cloudflare Pages**, a separate product for static sites. It still works, and many sites run on it. But a Worker with a folder can do the same and more, and Cloudflare puts its new features there.`,
      choose: {
        ask: 'What do you do?',
        options: [
          { say: 'Start a new site as a Worker with static assets.', good: true, why: 'You begin with files, and can add code, a database or a queue later without moving.' },
          { say: 'Move every old Pages project today.', why: 'There is no hurry. Move it when you need something that only Workers have. [Cloudflare has a guide](https://developers.cloudflare.com/workers/static-assets/migration-guides/migrate-from-pages/).' },
          { say: 'Put the files into [[R2]] and let a Worker read them from there.', good: 'almost', why: 'That is right for files that visitors upload, or that are huge. For the parts of the site itself, it is slower, and it costs a little for each request.' },
        ],
      },
    },
  ],
  ends: {
    keep: 'Whatever is the same for everybody should be a **file** and not a program. Files are kept close to whoever asks for them, they start nothing, and they cost nothing. Let your code answer only what really depends on the visitor.',
    use: ['Pages, styles, scripts, fonts and pictures that belong to the site.', 'Whole sites made by Astro, Hugo, React and others.'],
    not: ['Files that visitors upload, or that change without a new version of the site. They belong into [[R2]].', 'Single files over 25 MiB.'],
    numbers: ['workers.assets.free', 'workers.price.requests'],
    connects: 'You now have a complete site without a server: files for what stays, code for what changes. What is still missing is a memory. That is the next part.',
    ask: '/ship I have a folder with a static site. Put it on Cloudflare and add a small API at /api/tonight.',
  },
  recall: [
    { q: 'A site has 30 files per page and one API call. For how many of the 31 requests do you pay?', options: ['31', '1', '0'], answer: 1, why: 'Static files are free. Only the API starts your code.' },
    { q: 'An app draws `/stars/vega` in the browser. Which setting does it need?', options: ['404-page', 'none, that is the default', 'single-page-application'], answer: 2, why: 'Then the start page is sent for every address, and the script does the rest.' },
  ],
};
