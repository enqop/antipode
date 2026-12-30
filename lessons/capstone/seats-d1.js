// Each booking is a row in D1. First look, then write.
export async function takeSeat(env, who) {
  const { n } = await env.DB.prepare('SELECT COUNT(*) AS n FROM bookings').first();
  if (n >= 60) return null;
  await env.DB.prepare('INSERT INTO bookings (seat, who) VALUES (?, ?)').bind(n + 1, who).run();
  return n + 1;
}
