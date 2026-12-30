import { isPerson } from './door.js';
import { takeSeat } from './seats.js';
import { confirm, send } from './mail.js';
export { Evening } from './evening.js';

export default {
  async fetch(request, env, ctx) {
    const { pathname } = new URL(request.url);
    // The picture of the comet: from the mountain, or from a cache on the way.
    if (pathname !== '/book') return fetch(request);

    const { who, email, token } = await request.json();
    if (!(await isPerson(token))) return new Response('Are you a person?', { status: 403 });

    const seat = await takeSeat(env, who);
    if (!seat) return Response.json({ say: 'Sold out' }, { status: 409 });

    await confirm(env, ctx, { who, email, seat });
    return Response.json({ say: 'See you tonight!', seat });
  },

  // Only used if the emails go through a queue.
  async queue(batch, env) {
    for (const message of batch.messages) {
      try {
        await send(env, message.body);
        message.ack();
      } catch {
        message.retry();
      }
    }
  },
};
