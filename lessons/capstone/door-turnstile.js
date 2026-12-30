// The browser has got a token from Turnstile. We ask if it is real.
export async function isPerson(token) {
  const answer = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ secret: 'the-secret', response: token ?? '' }),
  });
  return (await answer.json()).success;
}
