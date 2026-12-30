// A password is never kept. What is kept is what comes out when it is stirred
// 100,000 times together with some salt.

const bytes = (hex) => Uint8Array.from(hex.match(/../g), (x) => parseInt(x, 16));
const text = (buffer) => [...new Uint8Array(buffer)].map((x) => x.toString(16).padStart(2, '0')).join('');

async function stir(password, salt) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  return crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: bytes(salt), iterations: 100_000 }, key, 256);
}

export async function scramble(password) {
  const salt = text(crypto.getRandomValues(new Uint8Array(16)));
  return { salt, hash: text(await stir(password, salt)) };
}

export async function fits(password, { salt, hash }) {
  return crypto.subtle.timingSafeEqual(await stir(password, salt), bytes(hash));
}

/** For addresses that do not exist, so that the answer takes just as long. */
export const NOBODY = { salt: '00'.repeat(16), hash: '00'.repeat(32) };
