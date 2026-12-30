// One Worker does everything: it makes the page, and it hands out every photo.
export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);

    if (pathname.startsWith('/photos/')) {
      const photo = await env.PHOTOS.get(pathname.slice(8));
      return new Response(photo.body, { headers: { 'content-type': 'image/jpeg' } });
    }

    const { free } = await env.DB.prepare('SELECT free FROM evenings WHERE day = ?').bind('Saturday').first();
    return new Response(`<h1>Quieto</h1> ${free} seats are free on Saturday. <img src="/photos/1.jpg">`, { headers: { 'content-type': 'text/html' } });
  },
};
