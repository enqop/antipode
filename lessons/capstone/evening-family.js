import { DurableObject } from 'cloudflare:workers';

// There is one of these in the whole world, and it does one thing at a time.
export class Evening extends DurableObject {
  take(who, seats) {
    const left = this.ctx.storage.kv.get('left') ?? 60;
    if (left === 0) return null;
    this.ctx.storage.kv.put('left', left - seats);
    return 61 - left;
  }
}
