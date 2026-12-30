// The tests stand where things break: at the last seat, at the second press of the
// button, and at the moment when somebody else does not answer.

import { runInDurableObject } from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { SEATS } from '../src/evening.ts';
import { book, internet, person, robot, wish } from './help.ts';

const evening = () => env.EVENING.getByName('comet');

beforeEach(() => void internet(person));
afterEach(async () => {
  vi.restoreAllMocks();
  await runInDurableObject(evening(), (_, state) => void state.storage.sql.exec('DELETE FROM bookings'));
});

it('sells the last seat once, however many want it in the same moment', async () => {
  for (let i = 0; i < 14; i++) await evening().book(wish({ seats: 4 }) as never);
  await evening().book(wish({ seats: 3 }) as never);
  expect(await evening().left()).toBe(1);

  const all = await Promise.all(Array.from({ length: 30 }, () => book(wish())));
  expect(all.filter((r) => r.status === 200)).toHaveLength(1);
  expect(all.filter((r) => r.status === 409)).toHaveLength(29);
  expect(await evening().left()).toBe(0);
});

it('does not put a family of four on two chairs, and lets the couple behind them in', async () => {
  for (let i = 0; i < 29; i++) await evening().book(wish({ seats: 2 }) as never);
  expect(await book(wish({ seats: 4 }))).toMatchObject({ status: 409, left: 2, say: 'There are only 2 seats left.' });
  expect(await book(wish({ seats: 2 }))).toMatchObject({ status: 200 });
  expect(await evening().left()).toBe(0);
});

it('gives the same ticket to somebody who presses the button twice', async () => {
  const mine = wish({ seats: 2 });
  const [a, b] = await Promise.all([book(mine), book(mine)]);
  const later = await book({ ...mine, token: 'already used' });
  expect(new Set([a.code, b.code, later.code]).size).toBe(1);
  expect(await evening().left()).toBe(SEATS - 2);
});

it('sells a seat again that somebody has given back', async () => {
  const { code } = await book(wish({ seats: 4 }));
  expect(await evening().giveBack(code!)).toBe(true);
  expect(await evening().giveBack(code!)).toBe(false);
  expect(await evening().left()).toBe(SEATS);
});

it('sells nothing to robots, and nothing at all if nobody can say who is one', async () => {
  vi.restoreAllMocks();
  internet(robot);
  expect(await book(wish())).toMatchObject({ status: 403 });
  expect(await book(wish({ token: undefined }))).toMatchObject({ status: 403 });
  vi.restoreAllMocks();
  internet({ 'challenges.cloudflare.com': () => Promise.reject(new Error('no answer')) });
  expect(await book(wish())).toMatchObject({ status: 403 });
  expect(await evening().left()).toBe(SEATS);
});

it.each([
  [{ seats: 0 }], [{ seats: -4 }], [{ seats: 5 }], [{ seats: 1.5 }], [{ seats: '2' }], [{ name: ' ' }], [{ name: 'x'.repeat(81) }], [{ email: 'ana' }], [{ id: 'short' }], [{ id: undefined }],
])('says no to %o, in one sentence', async (wrong) => {
  const r = await book(wish(wrong));
  expect(r.status).toBe(400);
  expect(r.say).toMatch(/^[A-Z].{10,60}[.?]$/);
});

it('does not fall over a body that is not a form', async () => {
  for (const body of [null, [], 7, 'hello']) expect((await book(body)).status).toBe(400);
});

it('slows down one address, and nobody else', async () => {
  const all = [];
  for (let i = 0; i < 7; i++) all.push((await book(wish({ email: 'no' }), '198.51.100.9')).status);
  expect(all.slice(0, 5)).toEqual([400, 400, 400, 400, 400]);
  expect(all.at(-1)).toBe(429);
  expect((await book(wish(), '198.51.100.10')).status).toBe(200);
});
