import { DurableObject } from 'cloudflare:workers';

export class Dome extends DurableObject {
  say(text) {
    this.ctx.storage.kv.put('latest', text);
  }
  latest() {
    return this.ctx.storage.kv.get('latest') ?? 'nothing yet';
  }
}

export default {
  async fetch(request, env) {
    const dome = env.DOME.getByName('tonight');

    if (request.method === 'POST') {
      await dome.say(await request.text());
      return new Response('sent');
    }
    // Every page asks this again and again.
    return new Response(await dome.latest());
  },
};
