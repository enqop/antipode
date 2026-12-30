// Who is asking? The session is in a cookie, and what belongs to it is in the database.
export async function who(request, env) {
  const session = request.headers.get('cookie')?.match(/session=([\w-]+)/)?.[1];
  if (!session) return null;
  return env.DB.prepare(
    'SELECT m.* FROM sessions s JOIN members m ON m.email = s.email WHERE s.id = ?',
  ).bind(session).first();
}
