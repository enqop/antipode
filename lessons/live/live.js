import { DurableObject } from 'cloudflare:workers';

export class Dome extends DurableObject {
  // Somebody connects. The line stays open.
  fetch(request) {
    const [visitor, dome] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(dome);
    return new Response(null, { status: 101, webSocket: visitor });
  }

  // The observer has something to say.
  say(text) {
    // Write here: send it to everybody who is connected.
  }
}

export default {
  async fetch(request, env) {
    const dome = env.DOME.getByName('tonight');

    if (request.method === 'POST') {
      await dome.say(await request.text());
      return new Response('sent');
    }
    return dome.fetch(request);
  },
};
