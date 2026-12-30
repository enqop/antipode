export default {
  async fetch(request) {
    // Three services, each somewhere else in the world.
    const weather = await ask('https://weather.example/quieto');
    const moon = await ask('https://moon.example/tonight');
    const comets = await ask('https://comets.example/visible');

    return Response.json({ weather, moon, comets });
  },
};

async function ask(url) {
  const response = await fetch(url);
  return response.json();
}
