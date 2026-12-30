import { page } from './page.js';

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/write') return letter(await request.json(), env);
    if (pathname === '/desk') return desk(env); // Access lets only our team in
    if (pathname.startsWith('/photos/')) return photo(pathname.slice(8), env);
    return new Response('Quieto Observatory. Do you have a question? Write to us!');
  },
};

// Somebody has written to us. The helper prepares an answer for Lucía.
async function letter({ from, text, photo = '' }, env) {
  const { results } = await env.DB.prepare('SELECT * FROM bookings').all();
  const { response } = await env.AI.run('@cf/ibm-granite/granite-4.0-h-micro', {
    messages: [
      { role: 'system', content: `You help Lucía at the observatory. Write a short, friendly answer to this letter.
Parking is below the gate, for cars up to 2.2 meters.
The bookings:
${results.map((b) => `The seats of ${b.email} are for the night of ${b.night}.`).join('\n')}` },
      { role: 'user', content: text },
    ],
  });
  await env.DB.prepare('INSERT INTO desk VALUES (?, ?, ?, ?)').bind(from, text, photo, response).run();
  return new Response('Thank you! Lucía will write to you.');
}

async function desk(env) {
  const { results } = await env.DB.prepare('SELECT * FROM desk').all();
  return page(results);
}

async function photo(name, env) {
  const file = await env.PHOTOS.get(name);
  if (!file) return new Response('Not found', { status: 404 });
  return new Response(file.body, { headers: { 'content-type': 'image/jpeg' } });
}
