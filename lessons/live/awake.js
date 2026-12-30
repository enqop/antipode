import { DurableObject } from 'cloudflare:workers';

export class Dome extends DurableObject {
  lines = new Set();

  fetch(request) {
    const [visitor, dome] = Object.values(new WebSocketPair());
    // The object holds the line itself. It has to stay awake.
    dome.accept();
    this.lines.add(dome);
    return new Response(null, { status: 101, webSocket: visitor });
  }

  say(text) {
    for (const line of this.lines) line.send(text);
  }
}

export { default } from './worker.js';
