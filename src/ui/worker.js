// The background thread that turns the planet. If somebody writes a loop that
// never ends, the page throws this thread away and starts another.
import './packed.js';
import { perform } from '../lesson.js';
import { run } from '../sim/run.js';
import { warm } from '../sim/sqlite.js';
import { alone } from './alone.js';

// Only these lines can speak with the page. Somebody's code finds no postMessage any more.
const answer = postMessage.bind(globalThis);
/** The database is the last thing that this thread gets from the network. */
const ready = warm().then(() => alone());
ready.catch(() => {}); // said below, to whoever asks first

addEventListener('message', async ({ data }) => {
  try {
    await ready;
    const result = data.kind === 'scene' ? await free(data) : await perform({ ...data, id: data.lesson });
    answer({ id: data.id, result });
  } catch (e) {
    answer({ id: data.id, result: { ok: false, mistake: { message: e.message, stack: e.stack } } });
  }
});

const SCENES = {
  'content/errors.js': () => import('../content/errors.js'),
  'content/playground.js': () => import('../content/playground.js'),
};

/** The playground, the museum of errors: a scene that is described by a module. */
async function free({ module, name, args }) {
  const m = await SCENES[module]();
  return m[name](args, run);
}
answer({ ready: true });
