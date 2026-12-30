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

export default defineConfig(({ command }) => ({
  base: './', // so that the built page also works in a folder
  resolve: { alias: { '@': new URL('./src/ui', import.meta.url).pathname } },
  plugins: [react(), tailwindcss()],
  worker: { format: 'es', rolldownOptions: { output } },
  build: { assetsInlineLimit: 0, chunkSizeWarningLimit: 1500, target: 'es2023', rolldownOptions: { output } },
  server: { host: '127.0.0.1' },
  // The built page runs with the same rules as on Cloudflare. While you develop, Vite needs more than they allow.
  preview: command === 'serve' ? { headers } : {},
}));
