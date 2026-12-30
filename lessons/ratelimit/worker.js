export default {
  async fetch(request, env) {
    const key = request.headers.get('x-api-key');
    if (!key) return new Response('Please ask us for a key. It is free.', { status: 401 });

    return fetch(request);
  },
};
