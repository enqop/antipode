import { fits, NOBODY } from './passwords.js';
import { sessionFor } from './sessions.js';

const HOUR = 3_600_000;

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    return pathname === '/login' ? login(request, env) : new Response('Not found', { status: 404 });
  },
};

async function login(request, env) {
  const { email, password } = await request.json();

  // Five wrong passwords, and the account is closed for an hour.
  const wrong = await env.DB.prepare('SELECT count(*) AS n FROM failures WHERE email = ? AND at > ?').bind(email, Date.now() - HOUR).first('n');
  if (wrong >= 5) return new Response('Too many wrong passwords. Your account is closed for an hour.', { status: 429 });

  const member = await env.DB.prepare('SELECT * FROM members WHERE email = ?').bind(email).first();
  const right = await fits(password, member ?? NOBODY);
  if (!member || !right) {
    await env.DB.prepare('INSERT INTO failures (email, at) VALUES (?, ?)').bind(email, Date.now()).run();
    return new Response('That does not fit together.', { status: 401 });
  }
  return sessionFor(member, env);
}
