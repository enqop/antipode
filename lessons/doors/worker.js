export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);

    if (pathname === '/') return html('<h1>Quieto</h1><p>Tonight: Saturn, 12 seats left.</p><small>comet 2.3</small>');

    // For the team. Access stands in front of this page and asks everybody for a login.
    if (pathname === '/office') {
      const { results } = await env.DB.prepare('SELECT email, night, seats FROM bookings').all();
      return html(`<h1>Bookings</h1>${results.map((b) => `<p>${b.email}, ${b.night}, ${b.seats} seats</p>`).join('')}`);
    }
    return new Response('Not found', { status: 404 });
  },
};

const html = (body) => new Response(body, { headers: { 'content-type': 'text/html' } });
