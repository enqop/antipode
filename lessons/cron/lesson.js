import { count, Response } from '../kit.js';
import { sunIsDown } from './sun.js';

const HOUR = 3600_000;
const DAY = 24 * HOUR;
/** What the clock on the wall of the observatory says. Chile changes to summer time in September. */
const wall = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Santiago', hour: '2-digit', minute: '2-digit' });
const at = (r, t) => wall.format(new Date(r.start + t));
const minutes = (hhmm) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));

/** A dome with a motor and a sensor. `stuck` is when the motor does not answer. */
function dome(stuck = () => false) {
  const did = [];
  let state = 'closed';
  return {
    did,
    internet: { 'dome.example': { at: 'SCL', ms: 300, handle: (request, planet) => {
      const what = new URL(request.url).pathname.slice(1);
      if (request.method === 'GET') return new Response(state);
      if (stuck(planet.now)) return (did.push({ what, t: planet.now, failed: true }), new Response('The motor does not answer', { status: 504 }));
      did.push({ what, t: planet.now });
      state = what === 'open' ? 'open' : 'closed';
      return new Response('done');
    } } },
  };
}
const scene = (d, start, length) => ({ start, for: length, resources: { internet: d.internet }, collect: () => ({ did: d.did }) });

/** The nights of a run, and when the dome was open. A picture says it faster. */
const nights = (r) => {
  const out = [];
  for (let t = 0, from = null; t <= r.end; t += 10 * 60_000) {
    const dark = sunIsDown(new Date(r.start + t)) && t < r.end - 600_000;
    if (dark && from == null) from = t;
    if (!dark && from != null) (out.push([from, t]), (from = null));
  }
  return out;
};
const domeLane = (r) => {
  const items = [];
  let from = null;
  for (const x of r.extra?.did ?? []) {
    if (x.failed) items.push({ start: x.t, end: x.t + 1, name: 'the motor does not answer', tone: 'bad' });
    else if (x.what === 'open' && from == null) from = x.t;
    else if (x.what === 'close' && from != null) (items.push({ start: from, end: x.t, name: 'open', tone: 'near' }), (from = null));
  }
  if (from != null) items.push({ start: from, end: r.end, name: 'open', tone: 'near' });
  return [{ group: 'The dome', items: items.sort((a, b) => a.start - b.start) }];
};
const onTheMountain = { wall: 'America/Santiago', lanes: domeLane, dark: nights };
const opened = (r) => r.extra.did.filter((x) => x.what === 'open' && !x.failed);

/** Sunset on the mountain, on the first evening of a run. Only for the reader: the code has its own sun. */
const SUNSET = { 1: '20:36', 4: '18:32', 7: '18:11', 9: '19:36', 12: '20:27' };

export default {
  id: 'cron',
  files: { 'src/index.js': 'open.js', 'wrangler.jsonc': 'wrangler.jsonc' },
  steps: [
    {
      title: 'Half past six',
      text: `
In July, the sun sets shortly after six on the mountain. The dome should open at 18:30, every evening, without anybody pressing a button.

A [[cron]] trigger is an alarm clock for a Worker. In \`wrangler.jsonc\` you say when. Five fields: minute, hour, day, month, day of the week. A star means “every”. At that time, Cloudflare calls the function \`scheduled\`.

\`30 18 * * *\` is half past six in the evening, every day. It looks right.`,
      show: ['wrangler.jsonc', 'src/index.js'],
      guess: {
        ask: 'What does the clock on the wall say when the dome opens?',
        options: ['18:30', '14:30, in bright sunshine', '22:30, four hours too late'],
        right: 1,
        why: (r) => `${at(r, opened(r)[0].t)}. All cron triggers follow [UTC](https://en.wikipedia.org/wiki/Coordinated_Universal_Time), the clock of Greenwich [^cron.utc]. In July, Chile is four hours behind. The telescope looked into the sun. Nearly every team in the world has made this mistake once.`,
      },
      views: ['lanes', 'logs'], ...onTheMountain,
      scene: () => scene(dome(), '2027-07-10T04:00:00Z', 2 * DAY),
      read: (r) => [['Clock on the wall', at(r, opened(r)[0].t)], ['Sunset', SUNSET[7]]],
    },
    {
      title: 'Set the alarm',
      text: `
Repair it. The dome should open at 18:30 on the clock of the observatory, which is four hours behind UTC.`,
      open: ['wrangler.jsonc'], show: ['wrangler.jsonc'],
      goal: {
        say: 'On both evenings the dome opens at 18:30 local time, and only then.',
        test: (r) => {
          const o = opened(r);
          if (!o.length) return 'The dome did not open at all.';
          const wrong = o.find((x) => at(r, x.t) !== '18:30');
          if (wrong) return `The dome opened at ${at(r, wrong.t)}.`;
          return o.length === 2 || `The dome opened ${o.length} times in two days.`;
        },
        met: '`30 22 * * *`. Write the local time in a comment next to it. The next person will be grateful, and it may be you.',
      },
      hints: ['18:30 and four hours more.', '`"30 22 * * *"`'],
      answer: { 'wrangler.jsonc': [['30 18 * * *', '30 22 * * *']] },
      views: ['lanes', 'logs'], ...onTheMountain,
      scene: () => scene(dome(), '2027-07-10T04:00:00Z', 2 * DAY),
      read: (r) => opened(r).slice(0, 3).map((x, i) => [`Evening ${i + 1}`, at(r, x.t)]),
    },
    {
      title: 'And in December?',
      text: `
It works. Everybody is happy and forgets about it. Months go by.`,
      files: { 'wrangler.jsonc': 'fixed.jsonc' },
      show: ['wrangler.jsonc'],
      break: {
        claim: 'If the dome opens after sunset today, it opens after sunset on every day.',
        broken: (r, k) => minutes(at(r, opened(r)[0].t)) < minutes(SUNSET[k.month]),
        because: 'Two things have moved. In September, Chile sets its clocks one hour forward, and UTC does not. And in December the sun sets more than two hours later than in July. A fixed time is a **guess about the world**, and the world moves.',
      },
      knobs: [{ id: 'month', label: 'Month', value: 7, options: [{ value: 1, label: 'Jan' }, { value: 4, label: 'Apr' }, { value: 7, label: 'Jul' }, { value: 9, label: 'Sep' }, { value: 12, label: 'Dec' }] }],
      views: ['lanes', 'logs'], ...onTheMountain,
      scene: ({ k }) => scene(dome(), `2027-${String(k.month).padStart(2, '0')}-${k.month === 4 ? 10 : 15}T12:00:00Z`, DAY),
      read: (r, k) => [['The dome opens at', at(r, opened(r)[0].t)], ['Sunset', SUNSET[k.month]]],
    },
    {
      title: 'Ask what should be',
      text: `
You could write twelve different times into the configuration. But there is a better way to think.

Do not ask: “What time is it?” Ask: **“How should things be right now, and how are they?”** If it is dark and the dome is closed, open it. If it is light and the dome is open, close it. In all other cases do nothing. Then let the clock ask this question every ten minutes.

There is a second reason for it. On the first evening, the motor does not answer for half an hour. A program that tries once a day would lose the whole night.`,
      files: { 'src/index.js': 'check.js', 'src/sun.js': 'sun.js', 'wrangler.jsonc': 'often.jsonc' },
      open: ['src/index.js'], show: ['src/index.js', 'src/sun.js', 'wrangler.jsonc'],
      goal: {
        say: 'In two December nights, the dome opens after sunset and closes before sunrise, although the motor does not answer at first. No command is sent twice.',
        test: (r) => {
          const broken = r.jobs.find((j) => j.error);
          if (broken) return broken.error.message;
          const { did } = r.extra;
          const good = did.filter((x) => !x.failed);
          if (!did.length) return 'The dome has not moved.';
          const o = good.filter((x) => x.what === 'open');
          const c = good.filter((x) => x.what === 'close');
          const early = o.find((x) => { const m = minutes(at(r, x.t)); return m > 6 * 60 && m < minutes(SUNSET[12]); });
          if (early) return `The dome opened at ${at(r, early.t)}, and the sun was still up.`;
          if (!o.length) return 'The dome never opened.';
          if (!c.length) return 'The dome opened and nobody closed it in the morning.';
          if (good.length > 4) return `${good.length} commands were sent to the motor. Four are enough. Look at the sensor first.`;
          return o.length === 2 && c.length === 2 || `The dome opened ${o.length} times and closed ${c.length} times in two nights.`;
        },
        met: 'The motor failed three times, and nobody had to do anything. Ten minutes later the question was asked again, and the answer was still “it should be open”. Such a program repairs itself. The largest systems in the world are built like this.',
      },
      hints: [
        'Two cases: `if (dark && dome === \'closed\')` and `if (!dark && dome === \'open\')`.',
        'The command is `await fetch(\'https://dome.example/open\', { method: \'POST\' });`, and `/close` in the morning.',
      ],
      answer: { 'src/index.js': [['    // Write here: what should the dome do?\n', "    if (dark && dome === 'closed') {\n      await fetch('https://dome.example/open', { method: 'POST' });\n    }\n    if (!dark && dome === 'open') {\n      await fetch('https://dome.example/close', { method: 'POST' });\n    }\n"]] },
      views: ['lanes', 'logs'], ...onTheMountain,
      scene: () => scene(dome((t) => t < 8.9 * HOUR), '2027-12-15T15:00:00Z', 2 * DAY),
      read: (r) => [['Commands that worked', String(count(r.extra.did, (x) => !x.failed))], ['The motor did not answer', `${count(r.extra.did, (x) => x.failed)}×`], ...opened(r).slice(0, 2).map((x, i) => [`Evening ${i + 1}, opened at`, at(r, x.t)])],
    },
  ],
  ends: {
    keep: 'Cron is an alarm clock that knows only [UTC](https://en.wikipedia.org/wiki/Coordinated_Universal_Time). A fixed time is a guess. If it matters, let the program ask every few minutes how things **should be**, and change only what is different.',
    use: ['Reports, cleaning up, refreshing data from another service.', 'Comparing: “should be” with “is”, every few minutes.', 'Starting a [[workflow]] for everything that takes long.'],
    not: ['Exactly one time for each user, such as “24 hours after the order”. Use a workflow with `step.sleep`, or an alarm in a [[Durable Object]].', 'Something that must happen within a second.'],
    numbers: ['cron.utc', 'cron.delay', 'cron.free'],
    real: {
      title: 'On your own account',
      say: 'You do not have to wait until 22:30 to try it. While `wrangler dev` runs, this address calls your function at once.',
      files: [['terminal', 'npx wrangler dev\ncurl "http://localhost:8787/cdn-cgi/local/scheduled"\ncurl "http://localhost:8787/cdn-cgi/local/scheduled?cron=30+22+*+*+*"']],
      after: 'To check an expression, read it aloud: “at minute 30, in hour 22, on every day”. `*/10 * * * *` is “every ten minutes”.',
    },
    connects: 'The observatory runs by itself now, and people have noticed. Not all of them are friendly. The next part is about the ones who knock on every door.',
    ask: '/in-my-code Look at our cron jobs. Which of them would break when the clocks change, and which would lose a day if they fail once?',
  },
  recall: [
    { q: 'You write `0 9 * * *` in Madrid, in summer. What time is it there when it runs?', options: ['09:00', '11:00', '07:00'], answer: 1, why: '9:00 UTC. In summer, Madrid is two hours ahead.' },
    { q: 'Why is “compare what should be with what is” better than “do it at 22:30”?', options: ['It runs less often, so it costs less', 'If it fails once, the next run repairs it', 'It always runs at the exact minute'], answer: 1, why: 'It also does not care about summer time or the season.' },
  ],
};
