import { who } from './login.js';

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    const me = await who(request, env);
    if (!me) return Response.json({ error: 'Please log in.' }, { status: 401 });

    // Who is coming tonight? So that people can find each other.
    if (pathname === '/api/tonight') {
      const { results } = await env.DB.prepare("SELECT id, seat, first_name FROM tickets WHERE night = '2027-01-04'").all();
      return Response.json(results);
    }

    // The id of a ticket is a random UUID, made with crypto.randomUUID().
    const [, id] = pathname.match(/^\/api\/tickets\/([\w-]+)$/) ?? [];
    if (id) {
      const ticket = await env.DB.prepare('SELECT * FROM tickets WHERE id = ?').bind(id).first();
      if (ticket) return Response.json(ticket);
    }
    return Response.json({ error: 'Not found' }, { status: 404 });
  },
};
