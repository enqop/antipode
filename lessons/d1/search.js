export default {
  async fetch(request, env) {
    const name = new URL(request.url).searchParams.get('star');

    const star = await env.DB.prepare(
      `SELECT name, constellation, magnitude FROM stars WHERE name = ?`
    ).bind(name).first();

    return Response.json(star);
  },
};
