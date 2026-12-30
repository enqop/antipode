// A second question: a number that only somebody with the right mailbox can know.

export async function askForCode(member, env) {
  const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000).padStart(6, '0');
  await env.DB.prepare('INSERT OR REPLACE INTO codes (email, code, until, tries) VALUES (?, ?, ?, 0)')
    .bind(member.email, code, Date.now() + 600_000).run();
  await env.EMAIL.send({
    from: 'login@quieto.example',
    to: member.email,
    subject: `${code} is your code`,
    text: 'Somebody has just used your password. If it was not you, please choose a new one.',
  });
  return Response.json({ next: 'code' }, { status: 202 });
}

/** The right number, within ten minutes, and not after five wrong ones. */
export async function memberWithCode(request, env) {
  const { email, code } = await request.json();
  const row = await env.DB.prepare('UPDATE codes SET tries = tries + 1 WHERE email = ? AND until > ? AND tries < 5 RETURNING code')
    .bind(email, Date.now()).first();
  // No row, no code, no entry. Without the first two questions, nothing would be equal to nothing.
  if (!row || typeof code !== 'string' || row.code !== code) return null;
  await env.DB.prepare('DELETE FROM codes WHERE email = ?').bind(email).run();
  return env.DB.prepare('SELECT * FROM members WHERE email = ?').bind(email).first();
}
