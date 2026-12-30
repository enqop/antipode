import { createExecutionContext, createMessageBatch, getQueueResult, runDurableObjectAlarm, runInDurableObject } from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import { afterEach, expect, it } from 'vitest';
import worker from '../src/index.ts';
import type { Letter } from '../src/mail.ts';
import { wish } from './help.ts';

const evening = () => env.EVENING.getByName('comet');
afterEach(async () => {
  await runInDurableObject(evening(), (_, state) => void state.storage.sql.exec('DELETE FROM bookings'));
});

/** A mail service that writes down what it gets, and is out of order as often as you say. */
function mail(fails = 0) {
  const out: { to: string; subject: string }[] = [];
  return { out, send: async (m: { to: string; subject: string }) => { if (fails-- > 0) throw new Error('421 try again later'); out.push(m); } };
}
async function deliver(codes: string[], service: ReturnType<typeof mail>) {
  const batch = createMessageBatch<Letter>('comet-mail', codes.map((code, i) => ({ id: String(i), timestamp: new Date(), body: { code }, attempts: 1 })));
  const ctx = createExecutionContext();
  await worker.queue(batch, { ...env, EMAIL: service as never });
  return getQueueResult(batch, ctx);
}

it('writes one letter, also if the queue brings the message twice', async () => {
  const { code } = (await evening().book(wish({ seats: 2 }) as never))!;
  const service = mail();
  await deliver([code, code], service);
  await deliver([code], service);
  expect(service.out).toEqual([expect.objectContaining({ to: 'ana@mail.example', subject: 'Your 2 seats for the comet' })]);
});

it('tries again later if the mail service is down, and forgets nobody', async () => {
  const { code } = (await evening().book(wish() as never))!;
  const service = mail(1);
  const first = await deliver([code], service);
  expect(first.explicitAcks).toEqual([]);
  expect(first.retryMessages).toHaveLength(1);
  await deliver([code], service);
  expect(service.out).toHaveLength(1);
});

it('does not write to somebody who has given the seat back', async () => {
  const { code } = (await evening().book(wish() as never))!;
  await evening().giveBack(code);
  const service = mail();
  expect((await deliver([code], service)).explicitAcks).toEqual(['0']);
  expect(service.out).toEqual([]);
});

it('keeps the letter if the queue does not answer', async () => {
  await evening().book(wish() as never);
  const state = (name: string) => runInDurableObject(evening(), (_, s) => s.storage.sql.exec<{ letter: string }>('SELECT letter FROM bookings').one().letter === name);
  await runInDurableObject(evening(), async (it) => {
    const own = it as unknown as { env: Env };
    const real = own.env;
    own.env = { ...real, MAIL: { sendBatch: () => Promise.reject(new Error('Queue send failed')) } as never };
    await expect(it.alarm()).rejects.toThrow('Queue send failed');
    own.env = real;
  });
  expect(await state('to write')).toBe(true);
  await runDurableObjectAlarm(evening());
  expect(await state('to write')).toBe(false);
});

it('forgets everybody after a month', async () => {
  await evening().book(wish() as never);
  await runInDurableObject(evening(), async (it, state) => {
    await it.alarm();
    state.storage.sql.exec('UPDATE bookings SET at = at - ?', 31 * 24 * 3600 * 1000);
    await it.alarm();
    expect(it.guests()).toEqual([]);
    expect(await it.book(wish() as never)).toMatchObject({ seats: 1 });
  });
});
