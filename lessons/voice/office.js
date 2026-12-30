// The office. Access stands in front of it and asks for a login and a second proof.
export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/') return new Response('Quieto. Tonight: Saturn.');
    if (pathname === '/office') {
      const { results } = await env.DB.prepare('SELECT email, night, seats FROM bookings').all();
      return Response.json(results);
    }
    return new Response('Not found', { status: 404 });
  },
};
