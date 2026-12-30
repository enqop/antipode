/**
 * Turnstile has looked at the visitor in the browser, and has given them a token.
 * That happened on their computer, so it proves nothing yet. We ask Cloudflare.
 */
export async function isPerson(token: unknown, ip: string, env: Env): Promise<boolean> {
  if (typeof token !== 'string' || !token || token.length > 2048) return false;
  try {
    const answer = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ secret: env.TURNSTILE_SECRET, response: token, remoteip: ip }),
      signal: AbortSignal.timeout(5000),
    });
    const { success } = await answer.json<{ success: boolean }>();
    return success === true;
  } catch (e) {
    // If nobody can say who this is, nobody gets in. The visitor can try again, a robot has won nothing.
    console.error({ what: 'the door does not answer', why: String(e) });
    return false;
  }
}
