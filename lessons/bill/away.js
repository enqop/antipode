// The page is a static file, and the Worker only answers one question. The
// photos stay where they have always been: with another cloud provider.
export default {
  async fetch(request, env) {
    const { free } = await env.DB.prepare('SELECT free FROM evenings WHERE day = ?').bind('Saturday').first();
    return Response.json({ free });
  },
};
