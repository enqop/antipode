import test from 'node:test';
import assert from 'node:assert/strict';
import { scene, go } from './help.mjs';

const queue = (consumer = {}) => ({ queues: { producers: [{ queue: 'photos', binding: 'PHOTOS' }], consumers: [{ queue: 'photos', ...consumer }] } });

test('Queues: the visitor does not wait for the work', async () => {
  const r = await go(scene(`export default {
      async fetch(r, env) { await env.PHOTOS.send({ id: 7 }); return new Response('thanks', { status: 202 }); },
      async queue(batch, env) { for (const m of batch.messages) { await scheduler.wait(20_000); console.log('done', m.body.id); } },
    };`, { config: queue({ max_batch_timeout: 0 }), people: [{ from: 'lisbon' }] }));
  assert.ok(r.visits[0].ms < 700);
  assert.equal(r.queues.photos.done.length, 1);
  assert.equal(r.jobs[0].logs[0].text, 'done 7');
});

test('Queues: full batches leave at once, the rest after the timeout', async () => {
  const r = await go(scene(`export default {
      async fetch(r, env) { await env.PHOTOS.sendBatch(Array.from({ length: 25 }, (_, i) => ({ body: i }))); return new Response('ok'); },
      async queue(batch) { console.log(batch.messages.length); },
    };`, { config: queue({ max_batch_size: 10, max_batch_timeout: 5 }), people: [{ from: 'lisbon' }] }));
  assert.deepEqual(r.jobs.map((j) => j.logs[0].text), ['10', '10', '5']);
  assert.ok(r.jobs[2].start - r.jobs[0].start > 4000);
});

test('Queues: one bad message brings back the whole batch, unless the good ones were acknowledged', async () => {
  for (const [ack, times] of [['', 4], ['m.ack();', 1]]) {
    const r = await go(scene(`export default {
        async fetch(r, env) { await env.PHOTOS.sendBatch([{ body: 'good' }, { body: 'bad' }]); return new Response('ok'); },
        async queue(batch) { for (const m of batch.messages) { console.log(m.body); if (m.body === 'bad') throw new Error('broken file'); ${ack} } },
      };`, { config: queue({ max_batch_timeout: 1, dead_letter_queue: 'broken' }), people: [{ from: 'lisbon' }] }));
    assert.equal(r.jobs.flatMap((j) => j.logs).filter((l) => l.text === 'good').length, times);
    assert.equal(r.queues.broken.waiting, ack ? 1 : 2);
  }
});

const NIGHT = (body) => `import { WorkflowEntrypoint } from 'cloudflare:workers';
  export class Night extends WorkflowEntrypoint { async run(event, step) { ${body} } }
  export default { async fetch(r, env) { const i = await env.NIGHT.create({ params: { target: 'M31' } }); return Response.json({ id: i.id }); } };`;
const config = { workflows: [{ name: 'night', binding: 'NIGHT', class_name: 'Night' }] };

test('Workflows: a failing step is tried again, and finished steps are not repeated', async () => {
  const r = await go(scene(NIGHT(`
      console.log('from the top');
      const a = await step.do('open the dome', async () => { console.log('dome'); return 1; });
      const b = await step.do('take the picture', { retries: { limit: 3, delay: '30 seconds', backoff: 'constant' } }, async ({ attempt }) => { if (attempt < 3) throw new Error('clouds'); return attempt; });
      return a + b;`), { config, people: [{ from: 'santiago' }] }));
  assert.equal(r.workflows[0].status, 'complete');
  assert.equal(r.workflows[0].output, 4);
  const logs = r.jobs[0].logs.filter((l) => l.level === 'log').map((l) => l.text);
  assert.deepEqual(logs, ['from the top', 'dome', 'from the top', 'from the top'], 'code outside the steps ran three times, the dome opened once');
});

test('Workflows: survive a machine that dies', async () => {
  const r = await go(scene(NIGHT(`
      await step.do('one', async () => { console.log('one'); });
      await step.do('two', async () => { await scheduler.wait(5000); console.log('two'); });
      return 'done';`), { config, people: [{ from: 'santiago' }], during: [{ at: 3000, do: (w) => w.crash() }] }));
  assert.equal(r.workflows[0].output, 'done');
  assert.equal(r.workflows[0].starts, 2);
  assert.deepEqual(r.jobs[0].logs.map((l) => l.text), ['one', 'two']);
});

test('Workflows: can wait for days and for people', async () => {
  const r = await go(scene(`import { WorkflowEntrypoint } from 'cloudflare:workers';
    export class Night extends WorkflowEntrypoint { async run(event, step) { await step.sleep('until tomorrow', '1 day'); const e = await step.waitForEvent('approval', { type: 'ok', timeout: '3 days' }); return e.payload.by; } }
    export default { async fetch(r, env) {
      if (r.method === 'POST') { await (await env.NIGHT.get('n1')).sendEvent({ type: 'ok', payload: { by: 'Inés' } }); return new Response('sent'); }
      await env.NIGHT.create({ id: 'n1' }); return new Response('started');
    } };`, { config, people: [{ from: 'santiago', do: async (v) => { await v.get('/'); await v.sleep(2 * 86_400_000); await v.post('/', ''); } }] }));
  assert.equal(r.workflows[0].output, 'Inés');
  assert.ok(r.usage['workers.cpu'] < 20, 'waiting used no processor time');
});

test('cron triggers fire at the right minutes', async () => {
  const r = await go(scene(`export default { fetch: () => new Response(''), async scheduled(c) { console.log(c.cron, new Date(c.scheduledTime).toISOString()); } };`, {
    config: { triggers: { crons: ['*/30 * * * *'] } }, start: '2027-08-01T22:10:00Z', for: 3600_000,
  }));
  assert.deepEqual(r.jobs.map((j) => j.logs[0].text), ['*/30 * * * * 2027-08-01T22:30:00.000Z', '*/30 * * * * 2027-08-01T23:00:00.000Z']);
});

test('work after the answer is cut off after 30 seconds', async () => {
  const r = await go(scene(`export default { async fetch(r, env, ctx) { ctx.waitUntil((async () => { for (let i = 0; i < 10; i++) { await scheduler.wait(5000); await env.K.put('photo-' + i, 'x'); } })()); return new Response('ok'); } };`, {
    config: { kv_namespaces: [{ binding: 'K' }] }, people: [{ from: 'lisbon' }], collect: (w) => w.kv('K').store.size,
  }));
  assert.equal(r.extra, 5);
  assert.match(r.visits[0].logs.at(-1).text, /cancelled/);
});
