import { fits, scramble } from './passwords.js';
import { whoIs } from './sessions.js';

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    const me = await whoIs(request, env);
    if (!me) return new Response('Please log in.', { status: 401 });

    if (pathname === '/my/password' && request.method === 'PUT') {
      const { old, new: next } = await request.json();
      if (!(await fits(old, me))) return new Response('The old password does not fit.', { status: 403 });
      const { salt, hash } = await scramble(next);
      await env.DB.prepare('UPDATE members SET salt = ?, hash = ? WHERE email = ?').bind(salt, hash, me.email).run();
      return new Response('Your password has been changed.');
    }
    if (pathname === '/my') return Response.json({ name: me.name, email: me.email, next: 'Monday, 21:00' });
    return new Response('Not found', { status: 404 });
  },
};
