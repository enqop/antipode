export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    const id = pathname.split('/').pop();

    if (request.method === 'PUT') {
      const { name } = await request.json();
      await env.BOOKINGS.put(id, JSON.stringify({ name }));
      return new Response('Booked');
    }
    const booking = await env.BOOKINGS.get(id, 'json');
    return new Response(`Welcome, ${booking.name.trim()}!`);
  },
};
