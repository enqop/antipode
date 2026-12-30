export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    const id = pathname.split('/').pop();

    if (request.method === 'PUT') {
      const { first, last } = await request.json();
      await env.BOOKINGS.put(id, JSON.stringify({ first, last }));
      return new Response('Booked');
    }
    const booking = await env.BOOKINGS.get(id, 'json');
    const first = booking.first ?? booking.name.split(' ')[0];
    return new Response(`Welcome, ${first}!`);
  },
};
