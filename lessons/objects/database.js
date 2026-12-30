export default {
  async fetch(request, env) {
    const { hour, who } = await request.json();

    const taken = await env.DB.prepare(
      `SELECT who FROM bookings WHERE hour = ?`
    ).bind(hour).first();
    if (taken) return Response.json({ ok: false, who: taken.who });

    await env.DB.prepare(
      `INSERT INTO bookings (hour, who) VALUES (?, ?)`
    ).bind(hour, who).run();
    return Response.json({ ok: true, who });
  },
};
