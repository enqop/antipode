export default {
  async fetch(request, env, ctx) {
    // Access writes down who has signed in.
    const who = request.headers.get('cf-access-authenticated-user-email');
    if (!who) return new Response('Who are you?', { status: 403 });

    console.log(`${who} opens the dome`);
    return new Response(`Good evening, ${who}. The dome is opening.`);
  },
};
