// The list for the door. Cloudflare Access stands in front of it and lets only the team
// through. But an address can be reached in more than one way, so this program does not
// take the doorman's word for it. It looks at the signature.

type Key = JsonWebKey & { kid: string };
const RSA = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
const bytes = (part: string) => Uint8Array.from(atob(part.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const read = <T>(part: string): T => JSON.parse(new TextDecoder().decode(bytes(part)));

/** Who is this? An address, or nobody. */
export async function member(request: Request, env: Env): Promise<string | null> {
  const [head, body, signature] = (request.headers.get('cf-access-jwt-assertion') ?? '').split('.');
  // Without settings there is no office. Closed is the right state for a door that nobody has thought about.
  if (!env.ACCESS_TEAM || !env.ACCESS_AUD || !head || !body || !signature) return null;
  try {
    const issuer = `https://${env.ACCESS_TEAM}.cloudflareaccess.com`;
    const { kid, alg } = read<{ kid: string; alg: string }>(head);
    if (alg !== 'RS256') return null; // The visitor does not choose how we check.

    const { keys } = await (await fetch(`${issuer}/cdn-cgi/access/certs`, { cf: { cacheTtl: 3600 } })).json<{ keys: Key[] }>();
    const jwk = keys.find((k) => k.kid === kid);
    if (!jwk) return null;
    const key = await crypto.subtle.importKey('jwk', jwk, RSA, false, ['verify']);
    if (!(await crypto.subtle.verify(RSA, key, bytes(signature), new TextEncoder().encode(`${head}.${body}`)))) return null;

    // The signature is real. Is it for us, and is it from today?
    const { iss, aud, exp, email } = read<{ iss: string; aud: string | string[]; exp: number; email?: string }>(body);
    const ours = iss === issuer && [aud].flat().includes(env.ACCESS_AUD) && exp > Date.now() / 1000;
    return ours && email ? email : null;
  } catch {
    return null;
  }
}

const safe = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export const list = (guests: { name: string; seats: number; code: string }[]) => `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Tonight</title><link rel="stylesheet" href="/style.css">
<main class="list"><h1>Tonight</h1><p>${guests.reduce((n, g) => n + g.seats, 0)} people</p>
<ul>${guests.map((g) => `<li><b>${safe(g.name)}</b> ${g.seats} <code>${g.code.slice(0, 8)}</code></li>`).join('')}</ul></main></html>`;
