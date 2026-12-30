export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/') return new Response('Quieto Observatory. Tonight: the moons of Jupiter.');
    if (pathname === '/tonight') {
      const { results } = await env.DB.prepare('SELECT night, SUM(seats) AS seats FROM bookings GROUP BY night').all();
      return Response.json(results);
    }
    return new Response('Not found', { status: 404 });
  },
};
