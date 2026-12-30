import { who } from './login.js';

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    const me = await who(request, env);
    if (!me) return Response.json({ error: 'Please log in.' }, { status: 401 });

    // The page “My details”: a form with a name and a phone number.
    if (pathname === '/api/me') {
      if (request.method === 'PUT') {
        const changes = await request.json();
        const next = { ...me, ...changes };
        await env.DB.prepare('UPDATE members SET name = ?, phone = ?, role = ? WHERE email = ?')
          .bind(next.name, next.phone, next.role, me.email).run();
        return Response.json(next);
      }
      return Response.json(me);
    }

    const [, id] = pathname.match(/^\/api\/tickets\/([\w-]+)$/) ?? [];
    if (id) {
      const ticket = await env.DB.prepare('SELECT * FROM tickets WHERE id = ?').bind(id).first();
      const allowed = ticket && (ticket.owner === me.email || me.role === 'staff');
      if (allowed) return Response.json(ticket);
    }
    return Response.json({ error: 'Not found' }, { status: 404 });
  },
};
