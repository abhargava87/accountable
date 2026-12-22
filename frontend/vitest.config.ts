import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config';

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
      // Fixed Supabase values, so no test depends on the developer's .env.
      env: {
        VITE_SUPABASE_URL: 'https://team.example.test',
        VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
      },
      css: false,
      coverage: {
        provider: 'v8',
        include: ['src/**/*.{ts,tsx}'],
        exclude: ['src/**/*.test.{ts,tsx}', 'src/test/**'],
        // npm run test:unit:frontend fails below this, for the unit tests.
        thresholds: { statements: 80, branches: 80, functions: 80, lines: 80 },
      },
    },
  }),
);
