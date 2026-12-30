export default {
  async fetch(request, env) {
    const name = new URL(request.url).searchParams.get('star');

    const { results } = await env.DB.prepare(
      `SELECT name, constellation FROM stars WHERE name = '${name}'`
    ).run();

    return Response.json(results);
  },
};
