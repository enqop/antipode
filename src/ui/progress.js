import { store } from './dom.js';
import { lessons } from '../content/curriculum.js';

const DAY = 86_400_000;
/** After how long a star begins to fade, longer each time it was remembered. */
const FADE = [3 * DAY, 10 * DAY, 30 * DAY, 90 * DAY];

export const progress = {
  all: () => store.get('lessons', {}),
  of: (id) => progress.all()[id] ?? {},
  save(id, change) {
    const all = progress.all();
    all[id] = { ...all[id], ...change };
    store.set('lessons', all);
  },
  /** 0 not begun, between 0 and 1 begun, 1 done. */
  part(id) {
    const p = progress.of(id);
    return p.finished ? 1 : p.steps ? Math.min(0.95, Math.max(0.08, (p.reached ?? 0) / p.steps)) : 0;
  },
  /** How bright: 1 on the day it was learned, less when it is time to look again. */
  light(id, now = Date.now()) {
    const p = progress.of(id);
    if (!p.finished) return 0;
    const wait = FADE[Math.min(FADE.length - 1, p.level ?? 0)];
    return Math.max(0.35, Math.min(1, 1.35 - (now - (p.seen ?? p.finished)) / wait / 1.5));
  },
  due: (now = Date.now()) => lessons.filter((l) => {
    const p = progress.of(l.id);
    return p.finished && now - (p.seen ?? p.finished) > FADE[Math.min(FADE.length - 1, p.level ?? 0)];
  }),
  next: () => lessons.find((l) => progress.part(l.id) > 0 && progress.part(l.id) < 1) ?? lessons.find((l) => !progress.of(l.id).finished),
};
