export default {
  async fetch(request, env) {
    const key = request.headers.get('x-api-key');
    // Is it one of ours? Otherwise anybody could invent a new key for every request.
    const owner = key && (await env.KEYS.get(key));
    if (!owner) return new Response('Please ask us for a key. It is free.', { status: 401 });

    return fetch(request);
  },
};
