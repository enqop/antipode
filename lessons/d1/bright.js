export default {
  async fetch(request, env) {
    const { results } = await env.DB.prepare(
      `SELECT name, magnitude FROM stars`
    ).run();

    return Response.json(results);
  },
};
