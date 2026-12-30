export default {
  async fetch(request, env) {
    const key = new URL(request.url).pathname.slice(1);

    const object = await env.SKY.get(key);
    if (!object) return new Response('No such picture', { status: 404 });

    const headers = new Headers();
    object.writeHttpMetadata(headers);
    headers.set('etag', object.httpEtag);
    return new Response(object.body, { headers });
  },
};
