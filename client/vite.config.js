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

export default defineConfig(({ command }) => {
  // Dev server only: the login page's demo-accounts menu shows and fills the seeded password.
  // Never set for `vite build`, so it can't end up in a production bundle.
  if (command === 'serve' && process.env.SEED_PASSWORD) {
    process.env.VITE_DEMO_PASSWORD = process.env.SEED_PASSWORD;
  }
  // Dev server only: the owner of a real test-student inbox can point the Lena tile at it
  if (command === 'serve' && process.env.LENA_LOGIN_EMAIL) {
    process.env.VITE_LENA_LOGIN_EMAIL = process.env.LENA_LOGIN_EMAIL;
  }

  return {
    plugins: [react()],
    server: {
      port: 5173,
      // The browser only ever talks to Vite; it forwards /api to Express. No CORS setup needed.
      proxy: {
        '/api': { target: `http://localhost:${apiPort}`, changeOrigin: true },
      },
    },
  };
});
