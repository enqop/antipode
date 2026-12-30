// Pull request 41: a button that removes old bookings.
export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);

    if (pathname === '/') return html('<h1>Quieto</h1><p>Tonight: Saturn, 12 seats left.</p><small>comet 2.4</small>');

    if (pathname === '/office/clean' && request.method === 'POST') {
      // Everything before today.
      const { meta } = await env.DB.prepare("DELETE FROM bookings WHERE night > date('2026-12-30')").run();
      return html(`<p>${meta.changes} old bookings removed.</p>`);
    }
    if (pathname === '/office') {
      const { results } = await env.DB.prepare('SELECT email, night, seats FROM bookings').all();
      return html(`<h1>Bookings</h1>${results.map((b) => `<p>${b.email}, ${b.night}, ${b.seats} seats</p>`).join('')}<button>Remove old bookings</button>`);
    }
    return new Response('Not found', { status: 404 });
  },
};

const html = (body) => new Response(body, { headers: { 'content-type': 'text/html' } });
