import { DurableObject } from 'cloudflare:workers';

// Where should each of these live? 'kv', 'd1' or 'object'
const WHERE = {
  notice: 'object',
  seats: 'kv',
  visits: 'kv',
};

export default {
  async fetch(request, env, ctx) {
    // Somebody buys a seat for tonight.
    if (request.method === 'POST') {
      return Response.json(await takeSeat[WHERE.seats](env));
    }
    // Somebody opens the page: show the notice, and note the visit.
    const notice = await readNotice[WHERE.notice](env);
    ctx.waitUntil(noteVisit[WHERE.visits](env));
    return new Response(notice);
  },
};

const readNotice = {
  kv: (env) => env.KV.get('notice'),
  d1: (env) => env.DB.prepare(`SELECT value FROM notices`).first('value'),
  object: (env) => env.TONIGHT.getByName('tonight').notice(),
};

const takeSeat = {
  async kv(env) {
    const left = Number(await env.KV.get('seats'));
    if (left > 0) await env.KV.put('seats', String(left - 1));
    return { ok: left > 0 };
  },
  async d1(env) {
    const left = await env.DB.prepare(`SELECT left FROM seats`).first('left');
    if (left > 0) await env.DB.prepare(`UPDATE seats SET left = ?`).bind(left - 1).run();
    return { ok: left > 0 };
  },
  object: (env) => env.TONIGHT.getByName('tonight').take(),
};

const noteVisit = {
  kv: (env) => env.KV.put(crypto.randomUUID(), new Date().toISOString()),
  d1: (env) => env.DB.prepare(`INSERT INTO visits VALUES (datetime())`).run(),
  object: (env) => env.TONIGHT.getByName('tonight').visit(),
};

export class Tonight extends DurableObject {
  notice() {
    return this.ctx.storage.kv.get('notice') ?? 'Dome open';
  }
  take() {
    const left = this.ctx.storage.kv.get('left') ?? 40;
    if (left > 0) this.ctx.storage.kv.put('left', left - 1);
    return { ok: left > 0 };
  }
  visit() {
    const n = this.ctx.storage.kv.get('visits') ?? 0;
    this.ctx.storage.kv.put('visits', n + 1);
  }
}
