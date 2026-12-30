import { fits, NOBODY } from './passwords.js';
import { sessionFor, whoIs } from './sessions.js';

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/login') return login(request, env);
    if (pathname === '/my') {
      const me = await whoIs(request, env);
      return me ? Response.json({ name: me.name, email: me.email }) : new Response('Please log in.', { status: 401 });
    }
    return new Response('Not found', { status: 404 });
  },
};

async function login(request, env) {
  const { email, password } = await request.json();
  const member = await env.DB.prepare('SELECT * FROM members WHERE email = ?').bind(email).first();

  // The same work and the same words for everybody.
  const right = await fits(password, member ?? NOBODY);
  if (!member || !right) return new Response('That does not fit together.', { status: 401 });
  return sessionFor(member, env);
}
