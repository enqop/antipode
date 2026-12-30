import { fits, NOBODY } from './passwords.js';
import { sessionFor } from './sessions.js';
import { askForCode, memberWithCode } from './codes.js';

const NO = () => new Response('That does not fit together.', { status: 401 });

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/login') return login(request, env);
    if (pathname === '/login/code') {
      const member = await memberWithCode(request, env);
      return member ? sessionFor(member, env) : NO();
    }
    return new Response('Not found', { status: 404 });
  },
};

async function login(request, env) {
  const { email, password } = await request.json();
  const member = await env.DB.prepare('SELECT * FROM members WHERE email = ?').bind(email).first();
  const right = await fits(password, member ?? NOBODY);
  if (!member || !right) return NO();

  // When do we ask for a code? The setting is in wrangler.jsonc.
  const ask = {
    never: false,
    leaked: request.headers.has('exposed-credential-check'),
    device: !(await knows(request, member, env)),
    always: true,
  }[env.ASK];
  return ask ? askForCode(member, env) : sessionFor(member, env);
}

/** Has this member used this browser before? It has a cookie from the last time. */
async function knows(request, member, env) {
  const id = /device=([\w-]+)/.exec(request.headers.get('cookie') ?? '')?.[1];
  return id && env.DB.prepare('SELECT 1 AS yes FROM devices WHERE id = ? AND email = ?').bind(id, member.email).first();
}
