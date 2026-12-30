export default {
  async fetch(request, env, ctx) {
    const page = `Tonight over ${request.cf.city}: clear sky.`;

    // The university wants to know how many people look, and from where.
    await report(request.cf.city);

    return new Response(page);
  },
};

function report(city) {
  return fetch('https://statistics.example/visit', {
    method: 'POST',
    body: JSON.stringify({ city }),
  });
}
