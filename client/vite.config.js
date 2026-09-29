import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Follow the API port from server/.env (macOS uses 5000 for AirPlay, so Mac users may change it).
try {
  process.loadEnvFile(fileURLToPath(new URL('../server/.env', import.meta.url)));
} catch {
  // no server/.env yet: use the default below
}
const apiPort = process.env.PORT || 5000;

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // The browser only ever talks to Vite; it forwards /api to Express. No CORS setup needed.
    proxy: {
      '/api': { target: `http://localhost:${apiPort}`, changeOrigin: true },
    },
  },
});
