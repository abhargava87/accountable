import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Where /api requests go. npm run dev sets it from ACCOUNTABLE_BACKEND_PORT.
const apiTarget = process.env.ACCOUNTABLE_API_TARGET ?? 'http://127.0.0.1:8000';

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': { target: apiTarget, changeOrigin: true },
    },
  },
});
