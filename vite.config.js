// The page is built with Vite. The simulator, the lessons and the command line do not need this: Node runs them as they are.
import { readFile, readdir } from 'node:fs/promises';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { headers } from './src/cli/serve.js';

/** One file for each lesson, with all its texts, so that a lesson is one question to the server. */
const output = {
  codeSplitting: {
    groups: [{ includeDependenciesRecursively: false, test: /[\\/]lessons[\\/][\w-]+[\\/]/, name: (id) => `lesson-${/[\\/]lessons[\\/]([\w-]+)[\\/]/.exec(id)[1]}` }],
  },
};

/**
 * Not every server sends the rules in public/_headers. GitHub Pages sends none of them. So the built page also
 * brings along what a page can say itself. Who may show it in a frame is only heard from a server.
 */
const rules = () => ({
  name: 'rules',
  apply: 'build',
  transformIndexHtml: () => [
    { tag: 'meta', injectTo: 'head-prepend', attrs: { 'http-equiv': 'Content-Security-Policy', content: headers['Content-Security-Policy'].replace(/; frame-ancestors [^;]+/, '') } },
    { tag: 'meta', injectTo: 'head-prepend', attrs: { name: 'referrer', content: headers['Referrer-Policy'] } },
  ],
});

/** Everything that somebody else made and that goes out with the page, with its license, in one text: licenses.txt. */
const licenses = () => ({
  name: 'licenses',
  apply: 'build',
  async generateBundle(_, bundle) {
    // The fonts and the styles are not in the code, so they are named. The packages in the code are found.
    const names = new Set(['@fontsource-variable/mona-sans', '@fontsource-variable/commit-mono', 'tailwindcss']);
    for (const file of Object.values(bundle)) for (const id of file.moduleIds ?? []) {
      const name = /.*[\\/]node_modules[\\/]((?:@[^\\/]+[\\/])?[^\\/]+)/.exec(id)?.[1];
      if (name) names.add(name.replace('\\', '/'));
    }
    const read = async (path) => (await readFile(new URL(path, import.meta.url), 'utf8')).trim();
    const parts = [
      ['Antipode', await read('./LICENSE')],
      ['sql.js and SQLite', await read('./vendor/sqlite.LICENSE')],
      ['The map', 'Made with Natural Earth, which is in the public domain. https://www.naturalearthdata.com'],
    ];
    for (const name of [...names].sort()) {
      const folder = new URL(`./node_modules/${name}/`, import.meta.url);
      const { version, license, homepage } = JSON.parse(await readFile(new URL('package.json', folder), 'utf8'));
      const own = (await readdir(folder)).find((f) => /^licen[sc]e/i.test(f));
      parts.push([`${name} ${version}`, own ? (await readFile(new URL(own, folder), 'utf8')).trim() : `${license}. ${homepage ?? ''}`]);
    }
    const line = '-'.repeat(72);
    this.emitFile({ type: 'asset', fileName: 'licenses.txt', source: `What Antipode is made of, and under which licenses.\n\n${parts.map(([name, text]) => `${line}\n${name}\n${line}\n\n${text}\n`).join('\n')}` });
  },
});

/**
 * Chats and social networks want the whole address of a picture. It is not known here, so
 * whoever puts the page online says it: SITE_URL=https://example.com npm run build
 */
const address = () => ({
  name: 'address',
  transformIndexHtml(html) {
    const site = process.env.SITE_URL;
    if (!site) return html;
    const base = new URL(site.endsWith('/') ? site : `${site}/`).href;
    return html.replace('<meta property="og:image" content="./social.jpg">', `<meta property="og:url" content="${base}">\n<meta property="og:image" content="${base}social.jpg">`);
  },
});

export default defineConfig(({ command }) => ({
  base: './', // so that the built page also works in a folder
  resolve: { alias: { '@': new URL('./src/ui', import.meta.url).pathname } },
  plugins: [react(), tailwindcss(), licenses(), address(), rules()],
  worker: { format: 'es', rolldownOptions: { output } },
  build: { assetsInlineLimit: 0, chunkSizeWarningLimit: 1500, target: 'es2023', rolldownOptions: { output } },
  server: { host: '127.0.0.1' },
  // The built page runs with the same rules as on Cloudflare. While you develop, Vite needs more than they allow.
  preview: command === 'serve' ? { headers } : {},
}));
