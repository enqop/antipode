import { store } from './dom.js';
import { lessons } from '../content/curriculum.js';
import { calls } from '../content/shift.js';

const DAY = 86_400_000;
/** What was answered wrongly comes back on the next day. */
const MISSED = 0.8 * DAY;
const wait = (p) => (p.missed != null ? MISSED : FADE[Math.min(FADE.length - 1, p.level ?? 0)]);
const plain = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
/** After how long a lesson begins to fade, longer each time it was remembered. */
const FADE = [3 * DAY, 10 * DAY, 30 * DAY, 90 * DAY];

export const progress = {
  all: () => plain(store.get('lessons', {})),
  of: (id) => plain(progress.all()[id]),
  save(id, change) {
    const all = progress.all();
    all[id] = { ...all[id], ...change };
    store.set('lessons', all);
  },
  finish: (id) => progress.save(id, { finished: Date.now(), seen: Date.now(), level: 0 }),
  miss: (id, n) => progress.save(id, { missed: n, level: 0, seen: Date.now() }),
  /** The steps that somebody has opened. Older notes only know how far they came. */
  visited(id) {
    const p = progress.of(id);
    return p.visited ?? Array.from({ length: p.reached === undefined ? 0 : p.reached + 1 }, (_, i) => i);
  },
  /** The night shift keeps its calls next to the lessons, each under its own name. */
  call: (id) => Object.values(plain(progress.of(`shift-${id}`).solved)).some(Boolean),
  calls: () => calls.filter((c) => progress.call(c.id)).length,
  /** 0 not begun, between 0 and 1 begun, 1 done. */
  part(id) {
    const p = progress.of(id);
    return p.finished ? 1 : p.steps ? Math.min(0.95, Math.max(0.08, progress.visited(id).length / (p.steps + 1))) : 0;
  },
  /** How bright: 1 on the day it was learned, less when it is time to look again. */
  light(id, now = Date.now()) {
    const p = progress.of(id);
    if (!p.finished) return 0;
    return Math.max(0.35, Math.min(1, 1.35 - (now - (p.seen ?? p.finished)) / wait(p) / 1.5));
  },
  due: (now = Date.now()) => lessons.filter((l) => {
    const p = progress.of(l.id);
    return (p.finished || p.missed != null) && now - (p.seen ?? p.finished) > wait(p);
  }),
  /** Where to go on: the lesson that was open last and is not done, and otherwise the first one that is new. */
  next() {
    const begun = lessons.filter((l) => progress.part(l.id) > 0 && progress.part(l.id) < 1);
    const opened = (l) => Number(progress.of(l.id).opened) || 0; // older notes do not know
    return begun.reduce((a, b) => (a && opened(a) >= opened(b) ? a : b), undefined) ?? lessons.find((l) => !progress.of(l.id).finished);
  },
  done: () => lessons.filter((l) => progress.of(l.id).finished).length,
  /** Everything about lessons and calls, and nothing else. The playground stays. */
  forget: () => store.set('lessons', {}),
};
