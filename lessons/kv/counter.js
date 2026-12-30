export default {
  async fetch(request, env) {
    const seen = Number(await env.NOTICES.get('visitors')) || 0;
    await env.NOTICES.put('visitors', String(seen + 1));

    return new Response(`${seen + 1}`);
  },
};
