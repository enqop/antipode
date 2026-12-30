export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    // Everything else belongs to the old site.

    const visible = Number(request.cf.latitude) < 30;
    return Response.json({ city: request.cf.city, visible });
  },
};
