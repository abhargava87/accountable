import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Where /api requests go. npm run dev sets it from ACCOUNTABLE_BACKEND_PORT.
const apiTarget = process.env.ACCOUNTABLE_API_TARGET ?? 'http://127.0.0.1:8000';

export default defineConfig({
  plugins: [react()],
  // The VITE_ settings (the Supabase address and publishable key) live in the repo's .env, next to the backend's (spec 2.6).
  envDir: '..',
  server: {
    proxy: {
      '/api': { target: apiTarget, changeOrigin: true },
    },
  },
});
