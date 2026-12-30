// Tickets. A member sees their own, and our team sees all of them.
export default {
  async fetch(request, env, ctx) {
    const id = Number(new URL(request.url).pathname.split('/').at(-1));
    const secret = /session=([\w-]+)/.exec(request.headers.get('cookie') ?? '')?.[1] ?? '';
    const me = await env.DB.prepare('SELECT id, email, role FROM sessions WHERE secret = ?').bind(secret).first();
    if (!me) return new Response('Please log in', { status: 401 });

    // Who has looked at what? Without this line, nobody can ever find out.
    // It gets the number of the login, and never the secret from the cookie: a log is read by many.
    ctx.waitUntil(env.DB.prepare('INSERT INTO log (at, session, ip, ticket) VALUES (?, ?, ?, ?)')
      .bind(Date.now(), me.id, request.headers.get('cf-connecting-ip'), id).run());

    const ticket = await env.DB.prepare("SELECT * FROM tickets WHERE id = ?1 AND (owner = ?2 OR ?3 = 'staff')")
      .bind(id, me.email, me.role).first();
    return ticket ? Response.json(ticket) : new Response('Not found', { status: 404 });
  },
};
