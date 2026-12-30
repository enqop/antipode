// The company that takes our payments calls this page: "Carla has paid."
// Every message is signed with a key that only they and we know.
export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname !== '/hooks/paid') return new Response('Quieto Observatory');
    const text = await request.text();
    if (!(await isReal(text, request.headers.get('signature') ?? '', env))) {
      return new Response('Who are you?', { status: 401 });
    }
    const { email, seats } = JSON.parse(text);
    await env.DB.prepare('INSERT INTO paid (email, seats) VALUES (?, ?)').bind(email, seats).run();
    return new Response('Thank you');
  },
};

async function isReal(text, signature, env) {
  const keys = { old: env.HOOK_KEY };
  for (const [name, key] of Object.entries(keys)) {
    if (!key) continue; // deleted
    if (same(await sign(text, key), signature)) {
      console.log(`signed with the ${name} key`);
      return true;
    }
  }
  return false;
}

const bytes = (text) => new TextEncoder().encode(text);

async function sign(text, key) {
  const k = await crypto.subtle.importKey('raw', bytes(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const signature = await crypto.subtle.sign('HMAC', k, bytes(text));
  return [...new Uint8Array(signature)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// Takes the same time for every wrong answer, so that nobody can learn from the clock.
function same(a, b) {
  return a.length === b.length && crypto.subtle.timingSafeEqual(bytes(a), bytes(b));
}
