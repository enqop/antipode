import { who } from './login.js';

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    const me = await who(request, env);
    if (!me) return Response.json({ error: 'Please log in.' }, { status: 401 });

    // Nobody needs more than ten tickets a minute. This stops the copying.
    const { success } = await env.PACE.limit({ key: me.email });
    if (!success) return Response.json({ error: 'Too many questions.' }, { status: 429 });

    const [, id] = pathname.match(/^\/api\/tickets\/([\w-]+)$/) ?? [];
    if (id) {
      const ticket = await env.DB.prepare('SELECT * FROM tickets WHERE id = ?').bind(id).first();
      if (ticket) return Response.json(ticket);
    }
    return Response.json({ error: 'Not found' }, { status: 404 });
  },
};
