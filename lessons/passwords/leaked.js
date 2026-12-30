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

  // Cloudflare has compared this password with its lists of stolen ones. If it is
  // in there, the request has a header: exposed-credential-check.
  return sessionFor(member, env);
}
