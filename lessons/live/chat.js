import { DurableObject } from 'cloudflare:workers';

export class Dome extends DurableObject {
  names = new Map();

  fetch(request) {
    const name = new URL(request.url).searchParams.get('name');
    const [visitor, dome] = Object.values(new WebSocketPair());

    this.ctx.acceptWebSocket(dome);
    this.names.set(dome, name);
    return new Response(null, { status: 101, webSocket: visitor });
  }

  // One of the visitors has written something.
  webSocketMessage(from, text) {
    const name = this.names.get(from);
    for (const line of this.ctx.getWebSockets()) line.send(`${name}: ${text}`);
  }
}

export default {
  fetch(request, env) {
    return env.DOME.getByName('tonight').fetch(request);
  },
};
