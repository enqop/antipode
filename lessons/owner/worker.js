import { who } from './login.js';

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);

    // Nobody gets past this line without a login.
    const me = await who(request, env);
    if (!me) return Response.json({ error: 'Please log in.' }, { status: 401 });

    const [, id] = pathname.match(/^\/api\/tickets\/([\w-]+)$/) ?? [];
    if (id) {
      const ticket = await env.DB.prepare('SELECT * FROM tickets WHERE id = ?').bind(id).first();
      if (ticket) return Response.json(ticket);
    }
    return Response.json({ error: 'Not found' }, { status: 404 });
  },
};
