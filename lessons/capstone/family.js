export { Evening } from './evening.js';

export default {
  async fetch(request, env) {
    const { who, seats } = await request.json();
    const first = await env.EVENING.getByName('comet').take(who, seats);
    console.log({ who, seats, first });
    if (!first) return Response.json({ say: 'Sold out' }, { status: 409 });
    return Response.json({ say: 'See you tonight!', first, seats });
  },
};
