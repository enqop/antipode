import { exports } from 'cloudflare:workers';
import { vi } from 'vitest';

export const wish = (more: Record<string, unknown> = {}) => ({ id: crypto.randomUUID(), name: 'Ana', email: 'ana@mail.example', seats: 1, token: 'from-the-browser', ...more });

let n = 0;
/** Somebody presses the button. Each from another address, if nothing else is said. */
export async function book(body: unknown, ip = `203.0.113.${(n = (n + 1) % 250)}`) {
  const r = await exports.default.fetch('https://comet.example/api/book', { method: 'POST', body: JSON.stringify(body), headers: { 'cf-connecting-ip': ip } });
  return { status: r.status, ...(await r.json<{ say: string; code?: string; seats?: number; left?: number }>()) };
}

/** The internet, as far as this program knows it. */
export function internet(answers: Record<string, (body: string) => Response | Promise<Response>>) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const { host } = new URL(input instanceof Request ? input.url : input);
    const answer = answers[host];
    if (!answer) throw new Error(`Nobody has said what ${host} answers.`);
    return answer(String(init?.body ?? ''));
  });
}
export const person = { 'challenges.cloudflare.com': () => Response.json({ success: true }) };
export const robot = { 'challenges.cloudflare.com': () => Response.json({ success: false, 'error-codes': ['invalid-input-response'] }) };
