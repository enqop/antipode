export default {
  async fetch(request, env, ctx) {
    const photo = new URL(request.url).pathname;
    ctx.waitUntil(develop(photo, env));

    return new Response('Thank you for the picture!', { status: 202 });
  },
};

async function develop(photo, env) {
  // The darkroom removes the noise from the picture. That takes time.
  await fetch(`https://darkroom.example${photo}`, { method: 'POST' });
  await env.EMAIL.send({
    from: 'gallery@quieto.example',
    to: `${photo.slice(1, -4)}@example.com`,
    subject: 'Your picture is in the gallery',
    text: `See it at https://quieto.example/gallery${photo}`,
  });
}
