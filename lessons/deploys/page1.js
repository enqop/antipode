export default {
  async fetch(request) {
    const { pathname } = new URL(request.url);
    if (pathname === '/') return new Response('<h1>Old page</h1> <script src="/map-a81f.js"></script>');
    if (pathname === '/map-a81f.js') return new Response('drawTheOldMap()');
    return new Response('Not found', { status: 404 });
  },
};
