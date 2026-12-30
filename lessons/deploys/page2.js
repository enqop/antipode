export default {
  async fetch(request) {
    const { pathname } = new URL(request.url);
    if (pathname === '/') return new Response('<h1>New page</h1> <script src="/map-c07d.js"></script>');
    if (pathname === '/map-c07d.js') return new Response('drawTheNewMap()');
    return new Response('Not found', { status: 404 });
  },
};
