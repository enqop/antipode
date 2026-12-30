export default {
  async fetch(request, env) {
    const dome = env.DOME.getByName('tonight');

    if (request.method === 'POST') {
      await dome.say(await request.text());
      return new Response('sent');
    }
    return dome.fetch(request);
  },
};
