export default {
  async fetch(request, env) {
    const { results } = await env.DB.prepare(
      `SELECT title FROM talks ORDER BY id`
    ).run();

    return Response.json(results);
  },
};
