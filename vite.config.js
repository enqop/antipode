// The page is built with Vite. The simulator, the lessons and the command line do not need this: Node runs them as they are.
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

export default defineConfig(({ command }) => ({
  base: './', // so that the built page also works in a folder
  resolve: { alias: { '@': new URL('./src/ui', import.meta.url).pathname } },
  plugins: [react(), tailwindcss(), rules()],
  worker: { format: 'es', rolldownOptions: { output } },
  build: { assetsInlineLimit: 0, chunkSizeWarningLimit: 1500, target: 'es2023', rolldownOptions: { output } },
  server: { host: '127.0.0.1' },
  // The built page runs with the same rules as on Cloudflare. While you develop, Vite needs more than they allow.
  preview: command === 'serve' ? { headers } : {},
}));
