// Where our simulator says something else than Cloudflare's runtime, and why we leave it so.
export const different = {
  'words, bytes and secrets: tooMany': 'Cloudflare’s network refuses more than 100,000 rounds of PBKDF2. The runtime on your own computer does not. We do what the network does.',
  'D1: execFails': 'We name the line with the mistake. The runtime always names the first one.',
  ...(globalThis.URLPattern ? {} : { 'requests and responses: pattern': 'Node has URLPattern since version 24. Browsers have it, too.' }),
};

/** What Wrangler says about our lessons, and what is right to leave as it is. */
export const fine = [
  /^Proxy environment variables detected/,
];
