export default {
  async fetch(request, env, ctx) {
    const city = request.cf.city;
    const visible = true;
    return Response.json({ city, visible });
  },
};
