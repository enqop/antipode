import { ms, max, count, Response } from '../kit.js';

const zone = { warm: true };
const S = 1000;
const darkroom = (seconds) => ({ 'darkroom.example': { at: 'SCL', ms: seconds * S, handle: (request) => (/\.pdf$/.test(request.url) ? new Response('not a picture', { status: 422 }) : new Response('done')) } });
const PEOPLE = [['ana', 'lima'], ['bruno', 'saopaulo'], ['greta', 'berlin'], ['kenji', 'tokyo'], ['priya', 'mumbai'], ['zoe', 'newyork']];
const name = (n) => n[0].toUpperCase() + n.slice(1);
const send = (extra = []) => [...PEOPLE.map(([n, from], i) => ({ from, name: name(n), at: i * 350, do: (v) => v.post(`/${n}.jpg`, 'picture') })), ...extra];
const mails = (r) => { const out = {}; for (const m of r.outbox) { const n = m.to.split('@')[0]; out[n] = (out[n] ?? 0) + 1; } return out; };
const most = (r) => { const m = mails(r); const n = max([0, ...Object.values(m)]); return [Object.keys(m).find((k) => m[k] === n), n]; };

export default {
  id: 'queues',
  files: { 'src/index.js': 'after.js', 'wrangler.jsonc': 'mail.jsonc' },
  steps: [
    {
      title: 'Nobody likes to wait',
      text: `
Visitors send their own pictures of the comet. A service called the darkroom removes the noise, and then an email says “Your picture is in the gallery”. For a small picture this takes some seconds, for a large one much longer.

The visitor only has to know one thing: **it has arrived**. You know a trick for that. With \`ctx.waitUntil\`, the Worker answers first and finishes the work afterwards.`,
      show: ['src/index.js'],
      break: {
        claim: 'With ctx.waitUntil nobody waits, and every picture is developed.',
        broken: (r) => r.outbox.length < r.visits.length,
        because: 'After the answer, a Worker has 30 seconds left [^workers.waituntil]. Then it is stopped, wherever it is. No error page, no email, no picture. The visitor was told “thank you”, and nobody will ever know. `waitUntil` is good for small things that may get lost. This is not one of them.',
      },
      knobs: [
        { id: 'way', label: 'The work happens', value: 'ctx.waitUntil(develop(photo, env));', file: 'src/index.js', at: /(pathname;\n    )[^\n]+/, options: [{ value: 'await develop(photo, env);', label: 'before the answer' }, { value: 'ctx.waitUntil(develop(photo, env));', label: 'after the answer' }] },
        { id: 'time', label: 'The darkroom needs', values: [3, 10, 20, 40, 60], value: 3, unit: 's' },
      ],
      views: ['lanes', 'answers', 'logs'],
      scene: ({ k }) => ({ zone, resources: { internet: darkroom(k.time) }, people: send() }),
      read: (r) => [['The longest wait', ms(max(r.visits.map((v) => v.ms)))], ['Pictures developed', `${r.outbox.length} of ${r.visits.length}`]],
    },
    {
      title: 'Put it in line',
      text: `
A restaurant does not cook at the table. The waiter writes the order on a piece of paper, puts it in the line, and is free for the next guest. The kitchen takes one paper after the other.

A [[queue]] is this line of papers. Your Worker puts a **message** into it, which takes a few milliseconds. Later, Cloudflare takes messages out, several at once, and gives them to the function \`queue\` in your code. It has fifteen minutes for each batch [^queues.time].

The kitchen is ready. The waiter still has to write the paper.`,
      files: { 'src/index.js': 'queue.js', 'wrangler.jsonc': 'wrangler.jsonc' },
      open: ['src/index.js'], show: ['src/index.js', 'wrangler.jsonc'],
      goal: {
        say: 'Nobody waits longer than one second, and all six pictures are developed, although each takes 40 seconds.',
        test: (r) => {
          const bad = r.visits.find((v) => v.status >= 400);
          if (bad) return bad.error?.message ?? `Somebody got status ${bad.status}.`;
          const slow = max(r.visits.map((v) => v.ms));
          if (slow > S) return `Somebody waited ${ms(slow)}.`;
          return r.outbox.length === 6 || `${r.outbox.length} of 6 pictures were developed. ${r.queues.photos?.done.length ? '' : 'The queue is empty. Nobody put anything in.'}`;
        },
        met: 'The answer and the work are now two separate things. If a thousand pictures arrive in one minute, the line becomes longer, and the visitors do not notice.',
      },
      hints: ['The queue is there as `env.PHOTOS`.', '`await env.PHOTOS.send({ photo });`'],
      answer: { 'src/index.js': [['    // Write here: put { photo } into the queue.\n', '    await env.PHOTOS.send({ photo });\n']] },
      views: ['lanes', 'answers', 'logs'],
      scene: () => ({ zone, resources: { internet: darkroom(40) }, people: send() }),
      read: (r) => [['The longest wait', ms(max(r.visits.map((v) => v.ms)))], ['Pictures developed', `${r.outbox.length} of 6`]],
    },
    {
      title: 'One rotten apple',
      text: `
Omar sends a PDF. The darkroom cannot develop that, and the code throws an error, as it should.

Then Ana calls. She has received the same email **four times**.

The messages travel in batches. If the function fails, Cloudflare cannot know how far it got. So the whole batch comes back, with all the pictures that were fine [^queues.batch]. That happens up to three more times [^queues.retry].`,
      open: ['src/index.js'], show: ['src/index.js', 'wrangler.jsonc'],
      goal: {
        say: 'Everybody with a real picture gets exactly one email. Omar’s PDF ends up in the queue “not-developed”.',
        test: (r) => {
          const [who, n] = most(r);
          if (n > 1) return `${name(who)} got ${n} emails.`;
          if (r.outbox.length < 6) return `Only ${r.outbox.length} of 6 people got an email.`;
          return r.queues['not-developed']?.waiting === 1 || 'The PDF has vanished. If you say that everything is done, nobody can look at it later.';
        },
        met: 'You now say for **each message** what became of it. The good ones are done and do not come back. The bad one is tried again alone, and in the end it lies in the [[dead letter queue]], where a person can look at it.',
      },
      hints: ['Each message has `message.ack()`, for “this one is done”, and `message.retry()`, for “bring me this one again”.', 'Put the work for one message into `try { … message.ack(); } catch { message.retry(); }`.'],
      answer: { 'src/index.js': [['      await develop(message.body.photo, env);\n', '      try {\n        await develop(message.body.photo, env);\n        message.ack();\n      } catch (error) {\n        console.error(error.message);\n        message.retry();\n      }\n']] },
      views: ['lanes', 'logs'],
      scene: () => ({ zone, resources: { internet: darkroom(4) }, people: send([{ from: 'istanbul', name: 'Omar', at: 900, do: (v) => v.post('/omar.pdf', 'a document') }]) }),
      read: (r) => [['Emails sent', String(r.outbox.length)], ['Most for one person', String(most(r)[1])], ['Lying in “not-developed”', String(r.queues['not-developed']?.waiting ?? 0)]],
    },
    {
      title: 'Twice is normal',
      text: `
Everything is right now. And still, two people get their email twice.

This is not a mistake in your code. A queue promises that each message arrives **at least once** [^queues.once]. If Cloudflare is not sure that you got it, it sends it again. Losing something would be worse.

So your code has to be able to meet the same message twice, and do no harm. There is a word for this: [[idempotent]]. A database helps. It has a table \`mailed\` in which every id can exist only once.`,
      files: { 'src/index.js': 'once.js', 'wrangler.jsonc': 'once.jsonc' },
      open: ['src/index.js'], show: ['src/index.js', 'wrangler.jsonc'],
      goal: {
        say: 'Two messages arrive twice. Everybody still gets exactly one email.',
        test: (r) => {
          const broken = r.jobs.find((j) => j.error);
          if (broken) return broken.error.message;
          const [who, n] = most(r);
          if (n > 1) return `${name(who)} got ${n} emails.`;
          return r.outbox.length === 6 || `Only ${r.outbox.length} of 6 people got an email.`;
        },
        met: 'The second time, the database says “I know this one”, and nothing happens. Now a message may come twice or ten times.',
      },
      because: 'One small gap is left. If the machine dies right **between** the note and the email, nobody gets an email. If you do it the other way round, somebody may get two. You cannot have both, so choose the smaller damage. Good mail and payment services close this gap: you give them the id, and they recognize a second try by themselves.',
      hints: [
        'Every message has an id that stays the same when it comes again: `message.id`.',
        'Write it down before the email: `INSERT OR IGNORE INTO mailed (id) VALUES (?)`. If it was there already, nothing is changed.',
        'The answer says how many rows changed: `const note = await env.DB.prepare(…).bind(message.id).run();` and then `if (note.meta.changes === 0) { message.ack(); continue; }`',
        'If the email fails, take the note back before `message.retry()`: `DELETE FROM mailed WHERE id = ?`. Otherwise the next try believes that the email has gone out.',
      ],
      answer: { 'src/index.js': [["      try {\n", "      const note = await env.DB.prepare(\n        `INSERT OR IGNORE INTO mailed (id) VALUES (?)`\n      ).bind(message.id).run();\n      if (note.meta.changes === 0) {\n        message.ack();\n        continue;\n      }\n\n      try {\n"], ["      } catch (error) {\n", "      } catch (error) {\n        // No email went out, so the note is not true. Take it back.\n        await env.DB.prepare(`DELETE FROM mailed WHERE id = ?`).bind(message.id).run();\n"]] },
      views: ['lanes', 'logs'],
      scene: () => ({ zone, resources: { internet: darkroom(4), queues: { photos: { twice: [1, 4] } }, d1: { gallery: { location: 'enam', schema: 'CREATE TABLE mailed (id TEXT PRIMARY KEY);' } } }, people: send() }),
      read: (r) => [['Messages worked on', String(r.queues.photos.done.length)], ['Emails sent', String(r.outbox.length)], ['People with two emails', String(count(Object.values(mails(r)), (n) => n > 1))]],
    },
  ],
  ends: {
    keep: 'Answer at once and put the work in a queue. Say for each message if it is done. And write the code so that the same message may come twice, because one day it will.',
    use: ['Emails, pictures, reports, calls to slow services.', 'Waves: the line becomes longer, and whatever is behind it is not crushed.', 'Many small writes. Collect a hundred messages and write them at once.'],
    not: ['An answer that the visitor needs now.', 'Several steps that build on each other, with pauses between them. That is a [[workflow]].', 'Tiny things that may get lost, such as a line of statistics. `ctx.waitUntil` is enough.'],
    numbers: ['queues.once', 'queues.batch', 'queues.retry', 'queues.time', 'queues.price', 'workers.waituntil'],
    real: {
      title: 'On your own account',
      say: 'Make the two queues once. The rest is in `wrangler.jsonc`. Sending email to anybody needs the paid plan and a domain of your own. On the free plan, you can write to addresses that you have confirmed.',
      files: [['terminal', 'npx wrangler queues create photos\nnpx wrangler queues create not-developed\nnpx wrangler deploy\nnpx wrangler tail']],
      after: 'Look into “not-developed” from time to time, or let a second Worker read it and write to you. A dead letter queue that nobody looks at is a rubbish bin.',
    },
    connects: 'One message, one piece of work. But a night at the telescope is a whole story: open the dome, wait for the clouds, take five pictures, close the dome. And at three in the morning, the power goes out.',
    ask: '/break-it What happens to my queue consumer if the mail service is down for an hour? And if a message comes twice?',
  },
  recall: [
    { q: 'A batch of ten messages. The eighth throws an error, and you have acknowledged nothing. What comes back?', options: ['The eighth', 'The eighth and the two after it', 'All ten'], answer: 2, why: 'Unless you called `ack()` for the ones that were done.' },
    { q: 'What does “at least once” ask of your code?', options: ['To answer before the next message comes', 'To do no harm when the same message comes again', 'To send every message twice, to be safe'], answer: 1, why: 'Idempotent. Pressing the button of the elevator again changes nothing.' },
  ],
};
