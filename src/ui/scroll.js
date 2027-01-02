// Where somebody was on each page. The browser would do this for documents, but here one document
// is all pages, and most of them arrive a moment after the address has changed.

const KEY = 'antipode-scroll';
let places = {};
try {
  places = JSON.parse(sessionStorage.getItem(KEY)) ?? {};
} catch {
  // Nothing kept, or not allowed. Then every page begins at its top.
}

/** The number of this entry in the history. Only an entry that was here before has one. */
const mine = () => history.state?.page;
let now = mine();
let back = now !== undefined;

const keep = () => {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(places));
  } catch {
    // As above.
  }
};
const enter = () => {
  back = mine() !== undefined;
  if (!back) history.replaceState({ ...history.state, page: `${Date.now()}-${Math.round(Math.random() * 1e6)}` }, '');
  now = mine();
};

/** Call once, before the first page. */
export function remember() {
  history.scrollRestoration = 'manual';
  enter();
  // Before everybody else hears of the new address: from now on, scrolling belongs to it.
  addEventListener('hashchange', enter);
  addEventListener('scroll', () => (places[now] = scrollY), { passive: true });
  addEventListener('pagehide', keep);
}

/** The page is there. Go to its top, or to where somebody has left it. `done` ends the waiting. */
export function arrive() {
  const to = back ? places[now] ?? 0 : 0;
  scrollTo({ top: to, behavior: 'instant' });
  if (!to) return () => {};
  // Some pages grow for a moment. Whoever scrolls in the meantime knows better.
  let frame = 0;
  const end = performance.now() + 1200;
  const stop = () => {
    cancelAnimationFrame(frame);
    for (const e of ['wheel', 'touchstart', 'keydown', 'pointerdown']) removeEventListener(e, stop);
  };
  const again = () => {
    if (Math.abs(scrollY - to) > 2) scrollTo({ top: to, behavior: 'instant' });
    if (performance.now() < end) frame = requestAnimationFrame(again);
    else stop();
  };
  for (const e of ['wheel', 'touchstart', 'keydown', 'pointerdown']) addEventListener(e, stop, { passive: true, once: true });
  frame = requestAnimationFrame(again);
  return stop;
}
