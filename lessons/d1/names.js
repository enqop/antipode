export default {
  async fetch(request, env) {
    const { results } = await env.DB.prepare(
      `SELECT name FROM stars WHERE name = 'Sirius'`
    ).run();

    return Response.json(results);
  },
};
