// The background thread that turns the planet. If somebody writes a loop that
// never ends, the page throws this thread away and starts another.
import './packed.js';
import { perform } from '../lesson.js';
import { run } from '../sim/run.js';

onmessage = async ({ data }) => {
  try {
    const result = data.kind === 'scene' ? await free(data) : await perform({ ...data, id: data.lesson });
    postMessage({ id: data.id, result });
  } catch (e) {
    postMessage({ id: data.id, result: { ok: false, mistake: { message: e.message, stack: e.stack } } });
  }
};

const SCENES = {
  'content/errors.js': () => import('../content/errors.js'),
  'content/playground.js': () => import('../content/playground.js'),
};

/** The playground, the museum of errors: a scene that is described by a module. */
async function free({ module, name, args }) {
  const m = await SCENES[module]();
  return m[name](args, run);
}
postMessage({ ready: true });
