export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/') return new Response('Quieto Observatory. Tonight: the moons of Jupiter.');
    return new Response('Not found', { status: 404 });
  },
};
