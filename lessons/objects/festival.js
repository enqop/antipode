import { DurableObject } from 'cloudflare:workers';

export class Night extends DurableObject {
  take(who) {
    const seats = this.ctx.storage.kv.get('seats') ?? 60;
    if (seats === 0) return { ok: false };
    this.ctx.storage.kv.put('seats', seats - 1);
    return { ok: true, seat: seats };
  }
}

export default {
  async fetch(request, env) {
    const { night, who } = await request.json();

    const desk = env.NIGHT.getByName('festival');
    return Response.json(await desk.take(who));
  },
};
