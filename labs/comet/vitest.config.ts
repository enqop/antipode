import { cloudflareTest } from '@cloudflare/vitest-plugin';
import { defineConfig } from 'vitest/config';

// The tests run inside workerd, the program that runs Workers at Cloudflare.
export default defineConfig({
  plugins: [
    cloudflareTest({
      wrangler: { configPath: './wrangler.jsonc' },
      miniflare: { bindings: { TURNSTILE_SECRET: 'a-secret-for-tests', ACCESS_TEAM: 'quieto', ACCESS_AUD: 'the-office' } },
    }),
  ],
});
