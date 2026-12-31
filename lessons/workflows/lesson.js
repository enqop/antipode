import { ms, count, Response } from '../kit.js';

const zone = { warm: true };
const MIN = 60_000;
/** 02:38 in the night, on the mountain. */
const start = '2027-07-10T06:38:00Z';
const clock = (t) => new Date(Date.parse(start) + t - 4 * 3600_000).toISOString().slice(11, 16);

/** The dome and the camera, and everything they were asked to do. */
function mountain({ clouds } = {}) {
  const did = [];
  const log = [];
  const handle = (device) => (request, planet) => {
    const what = new URL(request.url).pathname.slice(1);
    const cloudy = clouds && device === 'camera' && planet.now > clouds[0] && planet.now < clouds[1];
    if (!cloudy) did.push(device === 'dome' ? what : `picture of ${what}`);
    if (device === 'dome') log.push({ what, t: planet.now });
    return cloudy ? new Response('Clouds', { status: 503 }) : new Response('done');
  };
  return {
    did, log,
    internet: {
      'dome.example': { at: 'SCL', ms: MIN, handle: handle('dome') },
      'camera.example': { at: 'SCL', ms: (planet) => (clouds && planet.now > clouds[0] && planet.now < clouds[1] ? 2000 : 8 * MIN), handle: handle('camera') },
    },
  };
}
const times = (r, what) => count(r.extra.did, (d) => (what instanceof RegExp ? what.test(d) : d === what));
/** From 03:05 to 03:50. */
const CLOUDS = [27 * MIN, 72 * MIN];
const crash = { at: 22 * MIN, do: (w) => { w.say('03:00, the power goes out'); w.crash(); } };
const night = (m, more = {}) => ({ zone, start, resources: { internet: m.internet }, people: [{ from: 'santiago', name: 'the observer', browser: false }], collect: () => ({ did: m.did, log: m.log }), ...more });
/** When the dome was open. In the rain, too. */
const domeLane = (r) => {
  const items = [];
  for (const [i, x] of (r.extra?.log ?? []).entries()) {
    if (x.what === 'open' && !r.extra.log.slice(0, i).some((y) => y.what === 'open')) items.push({ start: x.t, end: r.extra.log.find((y, k) => k > i && y.what === 'close')?.t ?? r.end, name: 'open', tone: 'near' });
  }
  return [{ group: 'The dome', items }];
};
const onTheMountain = { wall: 'America/Santiago', lanes: domeLane };
const read = (r) => [['The dome was opened', `${times(r, 'open')}×`], ['Pictures taken', String(times(r, /picture/))], ['The night ended', r.workflows[0]?.status === 'complete' ? clock(r.end) : r.workflows[0]?.status === 'errored' ? 'with an error' : 'never']];

export default {
  id: 'workflows',
  files: { 'src/index.js': 'plain.js', 'wrangler.jsonc': 'wrangler.jsonc' },
  steps: [
    {
      title: 'Three in the morning',
      text: `
At 02:38 a program begins the night. It opens the dome, takes five pictures of eight minutes each, and closes the dome.

At 03:00, in the middle of the third picture, the power goes out in the data center where the program runs. A few seconds later, another machine takes over.

Computers do fail. Not often, but if a program runs for an hour every night, it will meet such a night.`,
      show: ['src/index.js', 'wrangler.jsonc'],
      guess: {
        ask: 'What does the program do on the new machine?',
        options: ['It goes on with the third picture', 'It begins again with the first line', 'Nothing. It is gone'],
        right: 1,
        why: (r) => `The new machine knows the program, but not how far it was. It opens the dome again, and takes ${times(r, /picture/)} pictures instead of 5. This time that is only annoying. If the program had sent invoices, it would be worse.`,
      },
      views: ['lanes', 'logs'], ...onTheMountain,
      scene: () => night(mountain(), { during: [crash] }),
      read,
    },
    {
      title: 'Write it down',
      text: `
A sailor writes a log. If somebody else has to take over, they read the last line and go on from there.

A [[workflow]] can do that. Put each piece of work into a **step**, with a name: \`step.do('open the dome', () => …)\`. When a step is done, its result is written down. After a crash the program still begins with the first line. But each step that is already in the log returns at once, and **nothing is done twice**.`,
      open: ['src/index.js'], show: ['src/index.js'],
      goal: {
        say: 'The power goes out at 03:00 again. The dome opens only once, and no finished picture is taken again.',
        test: (r) => {
          const w = r.workflows[0];
          if (!w) return 'No night has begun.';
          if (w.status !== 'complete') return `The night did not end well: ${w.error?.message ?? w.status}`;
          if (times(r, 'open') > 1) return `The dome was opened ${times(r, 'open')} times.`;
          const n = times(r, /picture/);
          return n === 5 || `${n} pictures were taken. The first two were finished already.`;
        },
        met: 'The first two pictures came from the log. The third was interrupted, so it was begun again. That is right: a step that nobody has seen finish is done once more. You know this from the queue. It is “at least once” again.',
      },
      hints: ['The first line becomes `await step.do(\'open the dome\', () => ask(\'dome.example/open\'));`', 'Every picture needs its own name: `` `picture of ${target}` ``', 'Do not forget to close the dome in a step, too.'],
      answer: { 'src/index.js': [
        ["    await ask('dome.example/open');\n", "    await step.do('open the dome', () => ask('dome.example/open'));\n"],
        ["      await ask(`camera.example/${target}`); // eight minutes of light\n", "      await step.do(`picture of ${target}`, () => ask(`camera.example/${target}`));\n"],
        ["    await ask('dome.example/close');\n", "    await step.do('close the dome', () => ask('dome.example/close'));\n"],
      ] },
      views: ['lanes', 'logs'], ...onTheMountain,
      scene: () => night(mountain(), { during: [crash] }),
      read,
      more: { title: 'What about the code between the steps?', text: 'It runs again after every restart, and also after every long pause. So do not put anything there that must happen only once, and nothing that is different each time, such as `Math.random()` or the current time. Put it into a step, and use the result.' },
    },
    {
      title: 'Clouds',
      text: `
At 03:05, clouds come. The camera answers “Clouds” and takes no picture. At 03:50 the sky is clear again.

If a step fails, the workflow tries it again by itself: after 10 seconds, then after 20, 40, 80 and 160 [^workflows.retries]. That is good for a server that is restarted. Clouds take longer. After five minutes the workflow gives up, and the whole night ends with an error.

And there is something worse. Look at what happens to the dome.`,
      files: { 'src/index.js': 'stepped.js' },
      open: ['src/index.js'], show: ['src/index.js'],
      goal: {
        say: 'The night waits until the clouds are gone. All five pictures are taken, and the dome is closed at the end.',
        test: (r) => {
          const w = r.workflows[0];
          if (w?.status !== 'complete') return `${w?.error?.message ?? 'The night has not ended.'}. The workflow gave up${times(r, 'close') ? '' : ', and the dome is still open. It will be open when the sun rises'}.`;
          const n = new Set(r.extra.did.filter((d) => /picture/.test(d))).size;
          if (n < 5 || r.end < CLOUDS[1]) return `The night ended at ${clock(r.end)} with ${n} of 5 pictures. The sky was clear again at ${clock(CLOUDS[1])}.`;
          return r.extra.did.at(-1) === 'close' || (times(r, 'close') ? 'The dome was closed, but not at the end.' : 'Nobody closed the dome.');
        },
        met: 'Patience belongs to the thing you are waiting for. A server needs seconds, clouds need an hour, and a person needs days. You say it for each step.',
      },
      because: 'What if the clouds stay all night? Then the workflow gives up after your last try, and the dome would still be open. For things that must happen **in any case**, put the pictures into `try { … }` and the closing into `finally { … }`. Think of the bad end as well as of the good one.',
      hints: [
        'A step can have settings between the name and the work: `step.do(name, { retries: … }, () => …)`.',
        'For example `{ retries: { limit: 12, delay: \'10 minutes\', backoff: \'constant\' } }`. It tries every ten minutes, for two hours.',
      ],
      answer: { 'src/index.js': [["      await step.do(`picture of ${target}`, () => ask(`camera.example/${target}`));\n", "      await step.do(\n        `picture of ${target}`,\n        { retries: { limit: 12, delay: '10 minutes', backoff: 'constant' } },\n        () => ask(`camera.example/${target}`),\n      );\n"]] },
      views: ['lanes', 'logs'], ...onTheMountain,
      scene: () => night(mountain({ clouds: CLOUDS })),
      read: (r) => [...read(r).slice(1), ['The dome is', times(r, 'close') ? 'closed' : 'open!']],
    },
    {
      title: 'Waiting for a person',
      text: `
The most beautiful picture goes to the gallery. But first Inés, who runs the observatory, has to agree. She reads her email when she has time.

A program that waits for a person used to be hard to write. You had to save everything in a database, and write a second program that continues later. Here it is one line: \`step.waitForEvent\`.`,
      files: { 'src/index.js': 'approval.js', 'wrangler.jsonc': 'approval.jsonc' },
      show: ['src/index.js'],
      guess: {
        ask: 'Inés answers after three days. How much processor time has the program used?',
        options: ['Three days', 'About a minute, for looking every now and then', 'Some milliseconds'],
        right: 2,
        why: (r) => `${ms(r.usage['workers.cpu'])} for everything. While it waits, the program is not in memory at all. Only its log exists. When the answer comes, it begins with the first line, reads the log, and is back where it was. Waiting uses no processor time [^workflows.idle], and it may take up to five years [^workflows.sleep].`,
      },
      knobs: [{ id: 'days', label: 'Inés answers after', value: 72, options: [{ value: 0.05, label: '3 minutes' }, { value: 1, label: '1 hour' }, { value: 72, label: '3 days' }, { value: 480, label: '20 days' }] }],
      views: ['lanes', 'logs'],
      scene: ({ k }) => ({
        zone,
        resources: { internet: { 'gallery.example': { at: 'IAD', ms: 100 } } },
        people: [{ from: 'santiago', name: 'the telescope', browser: false }, { from: 'lima', name: 'Inés', at: k.days * 60 * MIN, browser: false, do: (v) => v.post('/', '') }],
      }),
      read: (r) => [['From beginning to end', ms(r.end)], ['Processor time', ms(r.usage['workers.cpu'])], ['Started from the first line', `${r.workflows[0]?.starts ?? 0}×`]],
    },
    {
      title: 'Which one for what?',
      text: `
You now have three ways to do something later. They are a ladder: each one can do more than the one before, and needs a little more thought. Take the lowest step that is safe.`,
      show: null,
      sort: {
        bins: [['after', 'waitUntil'], ['queue', 'Queue'], ['flow', 'Workflow']],
        items: [
          { say: 'Count each visit in the statistics', best: 'after', also: { queue: 'Good when there are very many. You can write a hundred of them at once.' }, why: { after: 'It takes a moment, and if one is lost, nobody will be sad.', flow: 'A log with steps for one tiny number? Too much.' } },
          { say: 'Make small versions of 5,000 pictures', best: 'queue', why: { after: 'Thirty seconds after the answer, everything would be over.', queue: 'Many equal, independent pieces of work. Several run at the same time, and a broken one does not stop the others.', flow: 'Possible, one workflow for each picture. A queue is simpler and cheaper.' } },
          { say: 'Order a telescope: pay, reserve, ship, ask after two weeks if all is well', best: 'flow', why: { after: 'If this is lost in the middle, somebody has paid and gets nothing.', queue: 'You could do it with four queues and a database. That is a workflow that you built yourself.', flow: 'Steps that build on each other, with a long pause, and nothing may be lost or done twice.' } },
          { say: 'Send a “thank you” email after a booking', best: 'queue', also: { after: 'It works nearly always. If the mail service is slow or down, the email is lost.' }, why: { queue: 'The visitor does not wait, and if the mail service is down, it is tried again later.', flow: 'It would work. For one single step, a queue is enough.' } },
          { say: 'Delete an account: wait 30 days, then remove files, database rows and backups', best: 'flow', why: { after: 'Thirty seconds, not thirty days.', queue: 'A message can wait for 24 hours at most, and nobody would see how far the work is.', flow: 'A long pause, several steps, and somebody may ask in the middle: how far are you?' } },
        ],
      },
    },
  ],
  ends: {
    keep: 'A workflow writes a log. After a crash or a long pause it begins with the first line, and every finished step is skipped. Put everything that matters into a step, give each step the patience it needs, and think about the bad end.',
    use: ['Orders, bookings, onboarding, imports: several steps that build on each other.', 'Waiting for days, or for a person.', 'Long work with an AI model, where every step costs money and should not be repeated.'],
    not: ['One single piece of work. Take a [[queue]].', 'Anything the visitor is waiting for right now.'],
    numbers: ['workflows.retries', 'workflows.idle', 'workflows.sleep', 'workflows.price.steps'],
    real: {
      title: 'On your own account',
      say: 'A workflow is part of your Worker. After the deploy you can start one from the terminal and watch its steps.',
      files: [['terminal', 'npx wrangler deploy\nnpx wrangler workflows trigger night \'{"targets":["Moon","Saturn"]}\'\nnpx wrangler workflows instances describe night latest']],
    },
    connects: 'The night runs by itself now. But somebody still has to start it every evening. That can be automatic, too, and it is harder than it sounds.',
    ask: '/architect Our signup sends three emails over a week and creates an account in two systems. Queue or workflow? Show me the steps and what happens if each one fails.',
  },
  recall: [
    { q: 'A workflow crashes after step 3 of 5. What runs after the restart?', options: ['Everything again from the beginning, with all five steps', 'The program from the first line, but steps 1 to 3 come from the log', 'Only step 4 and 5, and nothing of the program before them'], answer: 1, why: 'And the code **between** the steps runs again. So keep it free of surprises.' },
    { q: 'What does a workflow cost while it waits three days for a person?', options: ['Three days of processor time', 'Nothing for the processor', 'One request per minute'], answer: 1, why: 'It is not in memory. Only its log is stored.' },
  ],
};
