import { ms, avg, max, oneEach } from '../kit.js';

const zone = { warm: true };
const TALKS = `CREATE TABLE talks (id INTEGER PRIMARY KEY, title TEXT);
INSERT INTO talks (title) VALUES ('How far is the Moon?'), ('The dark between the stars'), ('A comet comes home');`;
const GUESTS = `CREATE TABLE guests (id INTEGER PRIMARY KEY, who TEXT, text TEXT);
INSERT INTO guests (who, text) VALUES ('Ana', 'I saw Saturn!'), ('Bruno', 'Cold, and worth it.');`;
const WORLD = ['newyork', 'santiago', 'london', 'berlin', 'mumbai', 'tokyo', 'sydney'];
const db = (schema, replicas) => ({ d1: { guests: { location: 'enam', replicas, lag: 600, schema } } });
const people = [...oneEach(WORLD, { browser: false }), ...oneEach(WORLD, { browser: false, at: 4000 })];
const far = (r) => r.visits.slice(WORLD.length).filter((v) => !['newyork', 'santiago'].includes(v.from));

/** Somebody signs the guest book and then looks at it, the way a page does. */
const sign = (from, name, at, wait) => ({
  from, name, at, browser: false,
  do: async (v) => {
    const wrote = await v.post('/', { who: name, text: 'Hello from far away' });
    const mark = wrote.headers.get('x-d1-bookmark');
    await v.sleep(wait);
    await v.fetch('/', mark ? { headers: { 'x-d1-bookmark': mark } } : undefined);
  },
});
const looks = (r) => r.visits.filter((v) => v.method === 'GET');
const own = (v) => v.body.includes(`"${v.who}"`);

export default {
  id: 'replicas',
  files: { 'src/index.js': 'plain.js', 'wrangler.jsonc': 'wrangler.jsonc' },
  steps: [
    {
      title: 'One database, one place',
      text: `
The program of talks is in [[D1]]. The database stands in Virginia, on the east coast of the United States. The Workers are everywhere, and all of them have to ask there.

D1 can keep copies of the database in other parts of the world. They are called read [[replica]]s. In the dashboard it is a single switch.`,
      show: ['src/index.js'],
      guess: {
        ask: 'You turn on the switch and change nothing in the code. For whom does the page become faster?',
        options: ['For everybody far from Virginia', 'For everybody, a little', 'For nobody'],
        right: 2,
        why: () => 'Copies are always a little behind. A program that does not know this could show wrong things. That is why D1 keeps asking the original until your code says that it can deal with it [^d1.sessions]. A good default: slow and right before fast and wrong.',
      },
      knobs: [{ id: 'replicas', label: 'Read replication', value: true, options: [{ value: false, label: 'off' }, { value: true, label: 'on' }] }],
      views: ['planet', 'answers', 'journey'],
      scene: ({ k }) => ({ zone, resources: db(TALKS, k.replicas), people }),
      read: (r) => [['Average, far away', ms(avg(far(r).map((v) => v.ms)))], ['Slowest', ms(max(far(r).map((v) => v.ms)))]],
    },
    {
      title: 'Tell it that a copy will do',
      text: `
Your code says it with one word more. \`env.DB.withSession()\` opens a **session**: a row of questions that belong together. The questions in it may go to the nearest copy.

For the program of talks, an answer that is one second old hurts nobody.`,
      open: ['src/index.js'], show: ['src/index.js'],
      goal: {
        say: 'Everybody far from Virginia gets the program in less than 150 milliseconds.',
        test: (r) => { const f = far(r); const bad = f.find((v) => v.status !== 200); if (bad) return bad.error?.message ?? 'The page is broken.'; const s = max(f.map((v) => v.ms)); return s < 150 || `The slowest still waits ${ms(s)}. Its question goes all the way to Virginia.`; },
        met: 'Reading is now close for everybody. Writing still goes to Virginia: there is only one original.',
      },
      hints: ['Make a session first: `const db = env.DB.withSession();`', 'And then ask it: `db.prepare(…)` in place of `env.DB.prepare(…)`.'],
      answer: { 'src/index.js': [['await env.DB.prepare(', 'await env.DB.withSession().prepare(']] },
      views: ['planet', 'answers', 'journey'],
      scene: () => ({ zone, resources: db(TALKS, true), people }),
      read: (r) => [['Average, far away', ms(avg(far(r).map((v) => v.ms)))], ['Slowest', ms(max(far(r).map((v) => v.ms)))]],
    },
    {
      title: 'Where is my comment?',
      text: `
The guest book uses the same trick. Kenji in Tokyo writes “Hello from far away” and presses the button. The page says thank you and loads the list again.

The comment has been written. Nobody lost it.`,
      files: { 'src/index.js': 'guestbook.js' },
      show: ['src/index.js'],
      break: {
        claim: 'Whoever writes something will see it when the page loads again.',
        broken: (r) => looks(r).some((v) => !own(v)),
        because: 'The comment went to the original in Virginia. The list came from the copy in Singapore, which had not heard of it yet. For Kenji it looks as if the comment was lost. So he writes it **again**. Nearly every double comment on the internet has a story like this behind it.',
      },
      knobs: [{ id: 'wait', label: 'The page loads again after', values: [50, 200, 500, 1000, 3000], value: 3000, unit: 'ms' }],
      views: ['lanes', 'logs', 'planet'],
      scene: ({ k }) => ({ zone, resources: db(GUESTS, true), people: [sign('tokyo', 'Kenji', 0, k.wait)] }),
      read: (r) => looks(r).map((v) => [`${v.who} sees the own comment`, own(v) ? 'yes' : 'no']),
    },
    {
      title: 'Put in a bookmark',
      text: `
You could send everybody back to Virginia after they have written something. But for how long?

D1 has a better idea, and it is an old one: a [[bookmark]]. After each answer, \`db.getBookmark()\` gives you a short text that means “I have read up to here”. If you begin the next session with it, a copy will not answer with less. If it is behind, it waits until it has caught up.

The browser of the visitor carries the bookmark in a header called \`x-d1-bookmark\`. It already sends back what it gets. Your Worker has to do its part.`,
      files: { 'src/index.js': 'guestbook.js' },
      open: ['src/index.js'], show: ['src/index.js'],
      goal: {
        say: 'Kenji, Greta and Priya all see their own comment right away.',
        test: (r) => {
          const bad = r.visits.find((v) => v.status >= 400);
          if (bad) return bad.error?.message ?? `Somebody got status ${bad.status}.`;
          const without = looks(r).filter((v) => !own(v));
          if (!without.length) return !r.visits.every((v) => v.spans.every((s) => s.kind !== 'd1' || s.to === 'IAD')) || 'Everybody sees their comment, because every question goes to Virginia again. Can you keep the copies?';
          const wrote = r.visits.find((v) => v.method === 'POST');
          return wrote.headers['x-d1-bookmark'] ? `${without[0].who} still misses the own comment. The bookmark goes out, and does your code use it when it comes back?` : `${without[0].who} does not see the own comment. The answer to the comment carries no bookmark yet.`;
        },
        met: 'Everybody sees what they have done themselves, and still reads from nearby. Others may see it half a second later. Nobody notices **that**.',
      },
      hints: [
        'The answer to the `POST` needs a header: `{ status: 201, headers: { \'x-d1-bookmark\': db.getBookmark() } }`',
        'At the top, begin where the visitor stopped: `const from = request.headers.get(\'x-d1-bookmark\') ?? \'first-unconstrained\';`',
        'And then `env.DB.withSession(from)`.',
      ],
      answer: { 'src/index.js': [
        ['    const db = env.DB.withSession();\n', "    const from = request.headers.get('x-d1-bookmark') ?? 'first-unconstrained';\n    const db = env.DB.withSession(from);\n"],
        ["return new Response('thank you', { status: 201 });", "return new Response('thank you', {\n        status: 201,\n        headers: { 'x-d1-bookmark': db.getBookmark() },\n      });"],
      ] },
      views: ['lanes', 'logs', 'planet'],
      scene: () => ({ zone, resources: db(GUESTS, true), people: [sign('tokyo', 'Kenji', 0, 50), sign('berlin', 'Greta', 3000, 50), sign('mumbai', 'Priya', 6000, 50)] }),
      read: (r) => looks(r).map((v) => [`${v.who} sees the own comment`, own(v) ? `yes, after ${ms(v.ms)}` : 'no']),
    },
    {
      title: 'Which question may be late?',
      text: `
A replica is a question to you and not to the database: **who is hurt if this is one second old?** Look at four questions that the observatory asks.`,
      choose: {
        ask: 'Which of these should always ask the original?',
        options: [
          { say: 'The list of talks this month.', why: 'It changes twice a week. A copy is perfect.' },
          { say: 'How many seats are left, just before somebody pays.', good: true, why: 'Yes. Here an old answer costs money. Begin the session with `withSession(\'first-primary\')`. And even then, two people can ask at the same moment. The next lesson is about exactly that.' },
          { say: 'The number of visitors last year.', why: 'Last year does not change any more.' },
          { say: 'The guest book, for somebody who only reads.', why: 'They do not know that something is missing. Nobody is hurt.' },
        ],
      },
    },
  ],
  ends: {
    keep: 'Copies make reading fast everywhere, and they are always **a little behind**. D1 only uses them if your code opens a session. A bookmark makes sure that nobody misses what they have just done themselves.',
    use: ['Pages that many people read all over the world.', 'Databases with far more reading than writing. Copies share the work, too.'],
    not: ['The moment in which you decide about money or seats.', 'Making **writes** faster. They all go to the original.'],
    numbers: ['d1.sessions', 'd1.lag'],
    real: {
      title: 'On your own account',
      say: 'Turn on read replication in the dashboard: Storage and databases, D1, your database, Settings. Then ask which copy answered.',
      files: [['src/index.js', 'const db = env.DB.withSession();\nconst { results, meta } = await db.prepare(\'SELECT 1\').run();\nconsole.log(meta.served_by_region, meta.served_by_primary);']],
    },
    connects: 'You have seen two ways in which old answers cause trouble: with KV and with replicas. Sometimes that is not acceptable at all. If two people want the same telescope at the same hour, there has to be one place that decides.',
    ask: '/architect Our users are in Europe and Asia, and our D1 database is in the US. Should we use replicas, or move the database? What would break?',
  },
  recall: [
    { q: 'You switch on read replication. Nothing gets faster. Why?', options: ['It takes a day', 'The code does not open a session', 'Replicas are only for writing'], answer: 1, why: 'Without `withSession`, every query goes to the original.' },
    { q: 'What does a bookmark promise?', options: ['That everybody sees the newest data at the same moment', 'That you will not see less than you have seen before', 'That your question goes to the closest copy every time'], answer: 1, why: 'A copy that is behind waits until it has caught up to your bookmark.' },
  ],
};
