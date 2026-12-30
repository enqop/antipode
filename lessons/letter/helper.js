export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/write') return letter(await request.json(), env);
    return new Response('Quieto Observatory. Do you have a question? Write to us!');
  },
};

// Somebody has written to us. The helper answers, and Lucía can go home.
async function letter({ from, text }, env) {
  const { results } = await env.DB.prepare('SELECT * FROM bookings').all();
  const messages = [
    { role: 'system', content: `You help at the observatory. Write a short, friendly answer to this letter.
Parking is below the gate, for cars up to 2.2 meters.
The bookings:
${results.map((b) => `The seats of ${b.email} are for the night of ${b.night}.`).join('\n')}` },
    { role: 'user', content: text },
  ];
  try {
    const { response } = await env.AI.run('@cf/ibm-granite/granite-4.0-h-micro', { messages }, { gateway: { id: 'letters' } });
    await env.MAIL.send({ to: from, from: 'hello@quieto.example', subject: 'Your letter', text: response });
  } catch (error) {
    // The guard at the gateway has stopped a letter that gives orders.
    if (!error.message.includes('2016')) throw error;
  }
  return new Response('Thank you! We will write to you.');
}
