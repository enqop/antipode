export default {
  async fetch(request, env) {
    const form = await request.formData();
    const name = form.get('name');

    // The small box on the page puts a token into the form.
    const token = form.get('cf-turnstile-response');
    if (!token) return new Response('Please tick the box.', { status: 403 });

    const { meta } = await env.DB
      .prepare('INSERT INTO seats (name) SELECT ? WHERE (SELECT COUNT(*) FROM seats) < 60')
      .bind(name)
      .run();
    return meta.changes
      ? new Response(`A seat for ${name}. Bring a warm coat.`)
      : new Response('Sold out', { status: 409 });
  },
};
