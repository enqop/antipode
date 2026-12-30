// The background thread that turns the planet. If somebody writes a loop that
// never ends, the page throws this thread away and starts another.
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

/** The playground, the museum of errors: a scene that is described by a module. */
async function free({ module, name, args }) {
  const m = await import(new URL(module, new URL('../', import.meta.url)).href);
  return m[name](args, run);
}
postMessage({ ready: true });
