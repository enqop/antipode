// The page is a static file. The photos come from photos.quieto.example, a
// bucket with its own address, and a cache in front of it. Only one question
// is left for the Worker: how many seats are free?
export default {
  async fetch(request, env) {
    const { free } = await env.DB.prepare('SELECT free FROM evenings WHERE day = ?').bind('Saturday').first();
    return Response.json({ free });
  },
};
