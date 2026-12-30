import { fits, scramble } from './passwords.js';

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/') return new Response('Quieto Observatory. Tonight: Saturn. Questions? hello@quieto.example');
    if (pathname === '/login') return login(request, env);
    if (pathname === '/api/staff/password') return newPassword(request, env);
    return new Response('Not found', { status: 404 });
  },
};

// For Lucía, when a member calls and has forgotten the password.
async function newPassword(request, env) {
  try {
    if (request.headers.get('content-type') !== 'application/json') {
      return new Response('Please send JSON.', { status: 415 });
    }
    const form = await request.json();
    if (!form.member) return new Response('“member” is missing.', { status: 400 });
    if (!form.password) return new Response('“password” is missing.', { status: 400 });

    const who = await staff(request, env);
    if (!who) return new Response('Only for our team.', { status: 401 });

    const { salt, hash } = await scramble(form.password);
    await env.DB.batch([
      env.DB.prepare('UPDATE members SET salt = ?, hash = ? WHERE email = ?').bind(salt, hash, form.member),
      env.DB.prepare('INSERT INTO changes (member, by) VALUES (?, ?)').bind(form.member, who.name),
    ]);
    return new Response(`Done. ${form.member} can sign in now.`);
  } catch (error) {
    return new Response(error.stack, { status: 500 });
  }
}

async function login(request, env) {
  const { email, password } = await request.json();
  const member = await env.DB.prepare('SELECT * FROM members WHERE email = ?').bind(email).first();
  if (!member) return new Response('There is no member with this address.', { status: 404 });
  if (!(await fits(password, member))) return new Response('The password is wrong.', { status: 401 });

  const id = crypto.randomUUID();
  await env.DB.prepare('INSERT INTO sessions VALUES (?, ?, ?, ?)').bind(id, email, member.name, member.role).run();
  return new Response(`Good evening, ${member.name}.`, {
    headers: { 'set-cookie': `session=${id}; Path=/; HttpOnly; Secure; SameSite=Lax` },
  });
}

/** Our team has a session, too. Its number is in a cookie. */
async function staff(request, env) {
  const id = /session=([\w-]+)/.exec(request.headers.get('cookie') ?? '')?.[1];
  return id && env.DB.prepare("SELECT name FROM sessions WHERE id = ? AND role = 'staff'").bind(id).first();
}
