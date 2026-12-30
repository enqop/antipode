// The new page for tickets. Not finished yet, so nobody knows about it.
export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);

    if (pathname === '/') return html('<h1>Tickets</h1><p>Coming on Thursday.</p>');
    if (pathname === '/api/export') {
      // For Lucía. On Thursday I will put a login in front of it. Tomás
      const { results } = await env.DB.prepare('SELECT email, night, seats FROM bookings').all();
      return Response.json(results);
    }
    return new Response('Not found', { status: 404 });
  },
};

const html = (body) => new Response(body, { headers: { 'content-type': 'text/html' } });
