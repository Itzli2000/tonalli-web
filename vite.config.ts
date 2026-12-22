import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  // In development the API runs on localhost:3000. Proxying keeps everything on one
  // origin, so the session cookie works without a second domain.
  server: {
    proxy: {
      '/health': 'http://localhost:3000',
      '/settings': 'http://localhost:3000',
      '/home': 'http://localhost:3000',
      '/activity': 'http://localhost:3000',
      '/body': 'http://localhost:3000',
      '/training': 'http://localhost:3000',
      '/workouts': 'http://localhost:3000',
      '/exercises': 'http://localhost:3000',
      '/sync': 'http://localhost:3000',
      '/stages': 'http://localhost:3000',
      '/report': 'http://localhost:3000',
      '/sources': 'http://localhost:3000',
      '/renpho': 'http://localhost:3000',
      '/data': 'http://localhost:3000',
      '/auth': { target: 'http://localhost:3000', changeOrigin: false },
    },
  },
  test: {
    // Only the unit tests: e2e/ is Playwright's.
    include: ['src/**/*.test.{ts,tsx}'],
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    css: false,
  },
});
