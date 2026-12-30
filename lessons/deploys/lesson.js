import { count, ms, num } from '../kit.js';

const S = 1000;
/** Where the visitors of an evening come from. About one in four is from a country that is not in the list. */
const PLACES = ['santiago', 'santiago', 'lima', 'buenosaires', 'mexico', 'madrid', 'berlin', 'london', 'newyork', 'saopaulo', 'lisbon', 'sydney', 'tokyo', 'mumbai', 'lagos', 'paris'];
const crowd = (n, over) => (dice) => Array.from({ length: n }, (_, i) => ({ from: PLACES[Math.floor(dice() * PLACES.length)], at: (i / n) * over, browser: false }));
const wrong = (r) => r.visits.filter((v) => v.status >= 500);
const back = (r) => r.events.find((e) => e.rollback);
const next = (files) => ({ 'src/index.js': files['next/index.js'] });

/** The new version goes out after 20 seconds. Somebody looks every 30 seconds, and goes back when there are five errors. */
const friday = (percent) => ({ files }) => {
  let errors = 0;
  return {
    people: (dice) => crowd(900, 180 * S)(dice).map((p) => ({ ...p, do: async (v) => void ((await v.get('/')).status >= 500 && errors++) })),
    during: [{ at: 20 * S, do: async (w) => {
      await w.deploy(next(files), { percent });
      while (w.now < 170 * S) {
        await w.sleep(30 * S);
        if (errors >= 5) return w.rollback('quieto', 1);
      }
    } }],
  };
};

export default {
  id: 'deploys',
  files: { 'src/index.js': 'v1.js', 'next/index.js': 'v2.js', 'wrangler.jsonc': 'wrangler.jsonc' },
  steps: [
    {
      title: 'It works here',
      text: `
It is Friday, 18:20. Bruno has written something nice: the website now greets people in their own language. He tries it on his computer in Santiago, and it says “Buenas noches”. So he types \`npx wrangler deploy\` and goes home.

A few seconds later, the new version is in every city of the world.

Read the new code in \`next/index.js\`. Bruno has overlooked something.`,
      show: ['next/index.js', 'src/index.js'],
      guess: {
        ask: 'What happens now?',
        options: ['Nothing bad. It has been tested.', 'Visitors from countries that are not in the list see an error', 'All visitors see an error'],
        right: 1,
        why: (r) => `Japan, India, Nigeria and France are not in the list. There, \`hello\` is \`undefined\`, and \`undefined\` has no \`toUpperCase\`. ${wrong(r).length} people saw an error page before somebody looked at the graph and went back. **“It works here” is true. It only says something about here.**`,
      },
      views: ['answers', 'planet', 'logs'],
      scene: friday(100),
      read: (r) => [['Visitors with an error', num(wrong(r).length)], ['Until the way back', ms(back(r).at - 20 * S)]],
    },
    {
      title: 'One in ten first',
      text: `
You do not have to give a new version to everybody at once. Cloudflare can run both at the same time, and send only a part of the requests to the new one. It is called a gradual deployment. People also call it a [[canary]], after the birds that miners took along to warn them of bad air.

Somebody looks at the graph every 30 seconds, and goes back when there are five errors. How many visitors should get the new version first?`,
      show: ['next/index.js'], locked: true,
      knobs: [{ id: 'percent', label: 'For the new version', value: 100, options: [100, 50, 10, 1].map((value) => ({ value, label: `${value}%` })) }],
      goal: {
        say: 'The mistake is noticed within a minute and a half, and fewer than 10 visitors see an error.',
        test: (r) => {
          if (!back(r)) return `Nobody has noticed the mistake. Only ${wrong(r).length} visitors have seen it, and that looks like chance.`;
          if (back(r).at - 20 * S > 90 * S) return `It took ${ms(back(r).at - 20 * S)} until it was clear.`;
          return wrong(r).length < 10 || `${wrong(r).length} visitors have seen an error.`;
        },
        met: 'Ten percent. With fewer, you hurt fewer people, but it takes long until you can tell a mistake from bad luck. With more, you know it soon, and many have paid for it.',
      },
      because: 'How much is right depends on how many visitors you have. Here, there are 300 a minute. With 3 a minute, you would wait until Sunday. **Ask yourself: how long until the new version has answered a few hundred requests?**',
      views: ['answers', 'planet', 'logs'],
      scene: (x) => friday(x.k.percent)(x),
      read: (r) => [['Visitors with an error', num(wrong(r).length)], ['Noticed after', back(r) ? ms(back(r).at - 20 * S) : 'not at all']],
    },
    {
      title: 'Half old, half new',
      text: `
The next change is a new map. A page needs two requests: first the page itself, and then the script that the page asks for. The old page asks for \`/map-a81f.js\`, the new one for \`/map-c07d.js\`.

At the moment, half of the requests go to the new version.`,
      files: { 'src/index.js': 'page1.js', 'next/index.js': 'page2.js' },
      show: ['next/index.js', 'src/index.js'],
      break: {
        claim: 'Each visitor sees either the old map or the new map.',
        broken: (r) => r.visits.some((v) => v.status === 404),
        because: 'The version is chosen for **each request**, and not for each visitor [^versions.random]. Somebody gets the new page, and then asks the old version for the new script. It has never heard of it, and the map stays empty. The cure is a key: send something that belongs to the visitor in the header `Cloudflare-Workers-Version-Key`, for example the value of a cookie. A browser cannot do this by itself, but a [Transform Rule](https://developers.cloudflare.com/workers/configuration/versions-and-deployments/gradual-deployments/) can copy the cookie into the header. The same key leads to the same version, as long as you do not change the percentages. Turn the second switch.',
      },
      knobs: [
        { id: 'n', label: 'Visitors', value: 1, options: [1, 5, 40].map((value) => ({ value, label: String(value) })) },
        { id: 'key', label: 'A key for each visitor', value: false, options: [{ value: false, label: 'no' }, { value: true, label: 'yes' }] },
      ],
      views: ['answers', 'journey'],
      scene: ({ k, files }) => ({
        people: Array.from({ length: k.n }, (_, i) => ({ from: PLACES[i % PLACES.length], name: `visitor ${i + 1}`, at: S + i * 250, browser: false, do: async (v) => {
          const headers = k.key ? { 'cloudflare-workers-version-key': `visitor-${i}` } : {};
          const page = await v.get('/', { headers });
          await v.get(/src="([^"]+)"/.exec(page.text)[1], { headers });
        } })),
        during: [{ at: 0, do: (w) => w.deploy(next(files), { percent: 50 }) }],
      }),
      read: (r) => [['Visitors', num(r.visits.length / 2)], ['Without a map', num(count(r.visits, (v) => v.status === 404))]],
    },
    {
      title: 'The way back',
      text: `
\`npx wrangler rollback\` brings back the old version within seconds. That feels like an undo button. It is one for the **code**. It is not one for the data.

Bruno has changed the bookings. In the past, there was one \`name\`. Now there is a \`first\` and a \`last\`. The new version runs for a minute, and people book. Then there is another problem, and he goes back.

Look at what the old version does with a booking from the new one. Then change the new version, so that the way back stays open.`,
      files: { 'src/index.js': 'book1.js', 'next/index.js': 'book2.js' },
      open: ['next/index.js'], show: ['next/index.js', 'src/index.js'],
      goal: {
        say: 'After the way back, all three people can still open their booking. Change only the new version.',
        test: (r) => {
          const bad = r.visits.find((v) => v.method === 'GET' && v.status !== 200);
          return !bad || `${bad.who} opens a booking ${bad.start > 90 * S ? 'after the way back' : 'in the new version'} and sees an error.${bad.start > 90 * S ? ' The old version looks for a `name`.' : ''}`;
        },
        met: 'The new version writes both, the old field and the new ones. It looks like waste. But for a few days, two versions live side by side, and each of them can read what the other has written.',
      },
      hints: ['The old version needs `booking.name`. The new one can write it too.', '`JSON.stringify({ first, last, name: `${first} ${last}` })`'],
      answer: { 'next/index.js': [['JSON.stringify({ first, last })', 'JSON.stringify({ first, last, name: `${first} ${last}` })']] },
      because: 'It is done in three steps. **First** write both and read both. **Then**, when nobody needs the old version any more, convert the old data. **At the end**, stop writing the old field. With a database it is the same: first add the new column, and delete the old one weeks later.',
      views: ['answers', 'lanes', 'logs'],
      scene: ({ files }) => ({
        resources: { kv: { BOOKINGS: { 1: '{"name":"Ana Rojas"}' } } },
        people: [
          { from: 'lisbon', name: 'Rui', at: 10 * S, browser: false, do: (v) => v.fetch('/booking/2', { method: 'PUT', body: '{"first":"Rui","last":"Costa"}' }) },
          { from: 'tokyo', name: 'Kenji', at: 12 * S, browser: false, do: (v) => v.fetch('/booking/3', { method: 'PUT', body: '{"first":"Kenji","last":"Mori"}' }) },
          { from: 'lisbon', name: 'Rui', at: 20 * S, path: '/booking/2', browser: false },
          { from: 'santiago', name: 'Ana', at: 22 * S, path: '/booking/1', browser: false },
          ...[['lisbon', 'Rui', 2], ['santiago', 'Ana', 1], ['tokyo', 'Kenji', 3]].map(([from, name, id], i) => ({ from, name, at: (100 + i * 2) * S, path: `/booking/${id}`, browser: false })),
        ],
        during: [{ at: 5 * S, do: (w) => w.deploy(next(files)) }, { at: 90 * S, do: (w) => w.rollback('quieto', 1) }],
      }),
      read: (r) => r.visits.filter((v) => v.method === 'GET' && v.start > 90 * S).map((v) => [`${v.who}, after the way back`, v.status === 200 ? v.body : `error ${v.status}`]),
    },
    {
      title: 'Friday again',
      text: `
A week later, Friday, 17:40. A small change is ready. It repairs a spelling mistake on the front page, and Bruno has also “tidied up” the code of the booking a little. The comet comes tomorrow, and the evening is sold out.`,
      show: null,
      choose: {
        ask: 'What do you do?',
        options: [
          { say: 'Send the spelling mistake now, and the rest on Monday', good: true, why: 'Two changes, two decisions. The small one is easy to understand and easy to take back. The other one brings nothing for tomorrow, and could cost everything. **Small changes are safe because you can still see all of them at once.**' },
          { say: 'Send everything now, with 10% first', why: 'Better than all at once. But who looks at the graph at 23:00? A careful start is only careful if somebody watches.' },
          { say: 'Never change anything on a Friday', why: 'As a feeling it is healthy. As a rule, it makes the change on Monday larger. The day is not the problem, but the size, and whether somebody is there.' },
          { say: 'Send everything, because all tests are green', why: 'The tests were green last Friday too. They only know the mistakes that somebody has thought of.' },
        ],
      },
    },
  ],
  ends: {
    keep: 'Give a new version to a few visitors first, and look. Going back takes seconds, but it only brings back the code. So for some days, let the new version write data that the old one can read. And send small changes.',
    use: ['Every change of a site that people depend on.', 'Trying a version before anybody else sees it: `wrangler versions upload` gives it an address of its own.'],
    not: ['Going slowly without looking. Then you only hurt people more slowly.', 'Changing the database and the code in the same minute.'],
    numbers: ['versions.random', 'versions.rollback'],
    real: {
      title: 'On your own account',
      say: 'Take the Worker from the first lessons and change a word in it. Then let both versions run side by side.',
      files: [['terminal', '# Upload it, and give it to nobody yet. You get an address to try it.\nnpx wrangler versions upload --message "New greeting"\n\n# Give it 10% of the requests. Wrangler asks you for the numbers.\nnpx wrangler versions deploy\n\n# Look at what happens, live\nnpx wrangler tail --status error\n\n# And back\nnpx wrangler rollback']],
      after: 'Reload the page twenty times during the 10%. About two times you will see the new greeting.',
    },
    connects: 'Code has versions now, and a way back. The settings of your domain have neither, as long as somebody clicks them together by hand.',
    ask: '/ship Look at what I changed since the last deployment. What could go wrong, what do I watch, and how do I get back?',
  },
  recall: [
    { q: 'You give a new version 1% of the requests, and you have 50 visitors an hour. What is the problem?', options: ['Nobody gets it, because 1% of 50 is less than one', 'It takes days until you see if something is wrong', 'The same person gets it every time and complains'], answer: 1, why: 'One visitor every two hours sees it. That is not a test. Take more, or wait longer.' },
    { q: 'What does a rollback not bring back?', options: ['The settings of the old version', 'The data that the new version has written', 'The code that ran before'], answer: 1, why: 'So for a while, the new version has to write what the old one can read.' },
  ],
};
