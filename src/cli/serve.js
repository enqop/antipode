// The page, as `npm run build` has made it, for this computer only.

import { existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../dist', import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };

// The same headers as on Cloudflare: one file for both.
// Only the first part, which is about every file. How long a browser may keep something is different here: not at all.
const [, all] = /^\/\*\n((?: +.*\n?)+)/m.exec(await readFile(new URL('../../public/_headers', import.meta.url), 'utf8'));
export const headers = Object.fromEntries(all.trim().split('\n').map((l) => [l.trim().split(': ', 1)[0], l.slice(l.indexOf(': ') + 2)]));

/** Is there a page to show? */
export const built = () => existsSync(join(root, 'index.html'));

export function serve(port = Number(process.env.PORT ?? 4173)) {
  const server = createServer(async (request, response) => {
    try {
      const path = normalize(decodeURIComponent(new URL(request.url, 'http://x').pathname)).replace(/^([/\\]|\.\.)+/, '');
      if (/(^|[/\\])\./.test(path)) throw new Error('hidden');
      const body = await readFile(join(root, path || 'index.html'));
      response.writeHead(200, { ...headers, 'content-type': TYPES[extname(path || 'index.html')] ?? 'text/plain; charset=utf-8', 'cache-control': 'no-store' }).end(body);
    } catch {
      response.writeHead(404, { 'content-type': 'text/plain' }).end('Not found');
    }
  });
  return new Promise((ok, no) => {
    server.once('error', (e) => {
      if (e.code === 'EADDRINUSE' && !process.env.PORT && port < 4190) serve(port + 1).then(ok, no);
      else no(e.code === 'EADDRINUSE' ? new Error(`Something else is already using port ${port}. Choose another one: PORT=${port + 1} npm start`) : e);
    });
    server.listen(port, '127.0.0.1', () => ok({ server, url: `http://localhost:${port}` }));
  });
}
