// Eight roads and eight walls. Each wall has to close its own road, and no other, and
// nobody who only wants to see the sky may stand in front of it.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLesson, filesAt, patch, perform } from '../src/lesson.js';

const lesson = await loadLesson('siege');
const files = await filesAt(lesson, 1);
const { answer } = lesson.steps[1];
const [front] = answer['wrangler.jsonc'];
const [tests, data, place] = answer['zone.tf'];
const [search, login, ticket, book, , guide] = answer['src/index.js'];
const night = (changes) => perform({ id: 'siege', step: 1, files: Object.fromEntries(Object.entries(files).map(([f, text]) => [f, changes[f] ? patch(text, changes[f]) : text])) });
const closed = (r) => r.report.extra.roads.filter((x) => x.at !== 'inside' && !x.hole).map((x) => x.id);

const WALLS = {
  side: { 'wrangler.jsonc': [front] }, tests: { 'zone.tf': [tests] }, search: { 'src/index.js': [search] }, passwords: { 'src/index.js': [login] },
  number: { 'src/index.js': [ticket] }, seats: { 'src/index.js': [book] }, guide: { 'src/index.js': [guide] }, key: { 'zone.tf': [data, place] },
};
for (const [road, change] of Object.entries(WALLS)) {
  test(`one wall closes one road: ${road}`, async () => {
    const r = await night(change);
    assert.ok(r.ok, r.mistake?.message);
    assert.deepEqual(closed(r), [road]);
    assert.equal(r.goal.met, false);
  });
}

test('a key that opens only the programs still opens the house', async () => {
  const r = await night({ 'zone.tf': [data] });
  assert.ok(!closed(r).includes('key'));
});
test('four seats at a time is not four seats for each member', async () => {
  const r = await night({ 'src/index.js': [[book[0], `  if (seats > 4) return NO('Four seats, please.', 403);\n${book[0]}`]] });
  assert.ok(!closed(r).includes('seats'));
});
test('a doorman in front of everything also stops the people', async () => {
  const r = await night({ 'zone.tf': [[tests[0], `${tests[0]}    { type = "all_workers" },\n`]] });
  assert.match(r.goal.why, /cannot|does not|finds nothing/);
});
test('a key that works only from the wrong place stops our own computer', async () => {
  const r = await night({ 'zone.tf': [[place[0], place[1].replace('113.20', '113.99')]] });
  assert.match(r.goal.why, /The build computer cannot bring a new version/);
});
