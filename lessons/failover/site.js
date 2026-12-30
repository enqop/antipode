export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);

    if (pathname === '/book') {
      const { free } = await env.DB.prepare('SELECT free FROM evenings WHERE day = ?').bind('Saturday').first();
      return new Response(`${free} seats are free on Saturday.`);
    }

    // The program of tonight, and what the sensor next to the telescope says.
    const program = await env.NEWS.get('tonight');
    const sensor = await fetch('https://mountain.quieto.example/seeing');
    const seeing = await sensor.text();
    return new Response(`Tonight: ${program}. The air is ${seeing}.`);
  },
};
