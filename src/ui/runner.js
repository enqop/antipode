import address from './worker.js?worker&url';

/**
 * A thread that comes from an address follows the rules that the server sends with it, and some servers send none.
 * A thread that the page makes itself has the rules of the page. So the page makes one, and it gets the rest.
 */
function start() {
  const first = URL.createObjectURL(new Blob([`import ${JSON.stringify(new URL(address, location.href).href)};`], { type: 'text/javascript' }));
  return new Worker(first, { type: 'module' });
}

let thread = null;
let turn = 0;
let open = null;

const PATIENCE = 12_000;

/** Run something in the background. A new call cancels the one before. */
export function perform(job) {
  if (open) {
    // Still busy with something nobody waits for any more.
    thread?.terminate();
    thread = null;
    open.resolve({ ok: false, cancelled: true });
  }
  thread ??= start();
  const id = ++turn;
  return new Promise((resolve) => {
    const done = (result) => {
      clearTimeout(timer);
      if (open?.id === id) open = null;
      resolve(result);
    };
    const timer = setTimeout(() => {
      thread?.terminate();
      thread = null;
      done({ ok: false, mistake: { message: 'This took longer than twelve seconds, so it was stopped. Is there a loop that never ends?' } });
    }, PATIENCE);
    open = { id, resolve: done };
    thread.onmessage = ({ data }) => data.id === id && done(data.result);
    thread.onerror = (e) => {
      e.preventDefault();
      thread?.terminate();
      thread = null;
      done({ ok: false, mistake: { message: `The simulator could not start: ${e.message ?? 'unknown reason'}` } });
    };
    thread.postMessage({ ...job, id });
  });
}
