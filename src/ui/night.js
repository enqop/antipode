// What somebody writes in the playground. Each beginning keeps its own files, so that looking at
// another one takes nothing away.

import { beginnings } from '../content/playground.js';
import { store } from './dom.js';

/** The files of a night that came in a link are kept under this name. */
export const SENT = 'sent';
const first = (id) => beginnings.find((b) => b.id === id)?.files;
const sound = (f) => (f && typeof f === 'object' && !Array.isArray(f) && Object.values(f).every((t) => typeof t === 'string') ? f : undefined);

function read() {
  const saved = store.get('playground', {});
  const work = { ...saved.work };
  const from = saved.from ?? (saved.files || work[SENT] ? SENT : beginnings[0].id);
  // Older notes knew only one set of files.
  if (saved.files && !work[from]) work[from] = saved.files;
  return { from, work };
}
const same = (a, b) => Boolean(a && b) && Object.keys({ ...a, ...b }).every((k) => a[k] === b[k]);

export const night = {
  from: () => (first(read().from) || read().from === SENT ? read().from : beginnings[0].id),
  /** The files of a beginning, as somebody has left them. */
  files: (id) => ({ ...(sound(read().work[id]) ?? first(id) ?? first(beginnings[0].id)) }),
  /** The files that are open. */
  now: () => night.files(night.from()),
  changed: (id) => { const mine = sound(read().work[id]); return Boolean(mine) && !same(mine, first(id)); },
  sent: () => Boolean(sound(read().work[SENT])),
  /** Files that are as they came do not have to be kept. */
  keep(id, files) {
    const { work } = read();
    if (same(files, first(id))) delete work[id];
    else work[id] = files;
    store.set('playground', { from: id, work });
  },
  /** Back to how this beginning came. */
  again(id = night.from()) {
    const { work } = read();
    delete work[id];
    store.set('playground', { from: first(id) ? id : beginnings[0].id, work });
  },
};
