export default {
  async fetch(request, env) {
    // A small joy for our visitors.
    await env.DB.prepare('INSERT INTO visits (at) VALUES (?)').bind(Date.now()).run();
    const { n } = await env.DB.prepare('SELECT COUNT(*) AS n FROM visits').first();

    return new Response(`Welcome! You are visitor number ${n}.`);
  },
};
