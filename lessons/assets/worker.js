export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === '/api/tonight') {
      return Response.json({ sky: 'clear', dome: 'open' });
    }
    return new Response('Not found', { status: 404 });
  },
};
