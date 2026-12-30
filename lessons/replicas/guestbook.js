export default {
  async fetch(request, env) {
    const db = env.DB.withSession();

    if (request.method === 'POST') {
      const { who, text } = await request.json();
      await db.prepare(`INSERT INTO guests (who, text) VALUES (?, ?)`)
        .bind(who, text).run();
      return new Response('thank you', { status: 201 });
    }

    const { results } = await db.prepare(`SELECT who, text FROM guests`).run();
    return Response.json(results);
  },
};
