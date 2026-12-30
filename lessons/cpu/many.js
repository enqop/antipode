export default {
  async fetch(request) {
    const count = Number(new URL(request.url).searchParams.get('n'));

    // Ask every camera on the mountain at the same time.
    const cameras = Array.from({ length: count }, (_, i) => i);
    const pictures = await Promise.all(
      cameras.map((i) => fetch(`https://cameras.example/${i}`)),
    );
    return Response.json({ pictures: pictures.length });
  },
};
