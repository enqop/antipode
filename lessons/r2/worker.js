export default {
  async fetch(request, env) {
    const key = new URL(request.url).pathname.slice(1);

    // The telescope puts a new picture into the bucket.
    if (request.method === 'PUT') {
      await env.SKY.put(key, request.body, {
        httpMetadata: { contentType: 'image/fits' },
      });
      return new Response('stored', { status: 201 });
    }

    const object = await env.SKY.get(key);
    return new Response(object.body, {
      headers: { 'content-type': object.httpMetadata.contentType },
    });
  },
};
