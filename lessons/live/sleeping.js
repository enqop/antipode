import { DurableObject } from 'cloudflare:workers';

export class Dome extends DurableObject {
  fetch(request) {
    const [visitor, dome] = Object.values(new WebSocketPair());
    // Cloudflare holds the line. The object may sleep.
    this.ctx.acceptWebSocket(dome);
    return new Response(null, { status: 101, webSocket: visitor });
  }

  say(text) {
    for (const line of this.ctx.getWebSockets()) line.send(text);
  }
}

export { default } from './worker.js';
