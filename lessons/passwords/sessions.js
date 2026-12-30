// A session: a long random word that the browser shows with every visit.

export async function sessionFor(member, env) {
  const id = crypto.randomUUID();
  await env.DB.prepare('INSERT INTO sessions (id, email) VALUES (?, ?)').bind(id, member.email).run();
  return new Response(`Good evening, ${member.name}.`, {
    // HttpOnly: no script can read it. Secure: never without encryption.
    // SameSite=Lax: other websites cannot press buttons here in your name.
    headers: { 'set-cookie': `session=${id}; Path=/; Max-Age=2592000; HttpOnly; Secure; SameSite=Lax` },
  });
}

export async function whoIs(request, env) {
  const id = /session=([\w-]+)/.exec(request.headers.get('cookie') ?? '')?.[1];
  return id
    ? env.DB.prepare('SELECT s.id AS session, m.* FROM sessions s JOIN members m ON m.email = s.email WHERE s.id = ?').bind(id).first()
    : null;
}
