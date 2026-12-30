export default {
  // A visitor sends a picture.
  async fetch(request, env) {
    const photo = new URL(request.url).pathname;

    // Write here: put { photo } into the queue.

    return new Response('Thank you for the picture!', { status: 202 });
  },

  // Cloudflare calls this when there is something in the queue.
  async queue(batch, env) {
    for (const message of batch.messages) {
      await develop(message.body.photo, env);
    }
  },
};

async function develop(photo, env) {
  const answer = await fetch(`https://darkroom.example${photo}`, { method: 'POST' });
  if (!answer.ok) throw new Error(`${photo} is not a picture`);
  await env.EMAIL.send({
    from: 'gallery@quieto.example',
    to: `${photo.slice(1, -4)}@example.com`,
    subject: 'Your picture is in the gallery',
    text: `See it at https://quieto.example/gallery${photo}`,
  });
}
