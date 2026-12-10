import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// Follow the API port from server/.env (macOS uses 5000 for AirPlay, so Mac users may change it).
try {
  process.loadEnvFile(fileURLToPath(new URL('../server/.env', import.meta.url)));
} catch {
  // no server/.env yet: use the default below
}
const apiPort = process.env.PORT || 5000;

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, fileURLToPath(new URL('.', import.meta.url)), 'VITE_LENA_LOGIN_EMAIL');
  const lenaEmail = process.env.LENA_LOGIN_EMAIL || env.VITE_LENA_LOGIN_EMAIL || '';
  const demoPassword =
    command === 'serve' && mode === 'development' ? process.env.SEED_PASSWORD || '' : '';

  return {
    plugins: [
      react(),
      {
        name: 'advisa-loopback-demo-only',
        configResolved({ server }) {
          if (demoPassword && !['localhost', '127.0.0.1', '::1'].includes(server.host)) {
            throw new Error('Demo autofill requires the Vite server to bind to loopback.');
          }
        },
      },
    ],
    // Publish only the specific values used by the development-only selector.
    envPrefix: [],
    define: {
      'import.meta.env.VITE_DEMO_PASSWORD': JSON.stringify(demoPassword),
      'import.meta.env.VITE_LENA_LOGIN_EMAIL': JSON.stringify(command === 'serve' ? lenaEmail : ''),
    },
    // The shell and lazy routes must share the same React, Router and Emotion contexts.
    resolve: {
      dedupe: ['react', 'react-dom', 'react-router', 'react-router-dom', '@emotion/react'],
    },
    // Keep context-bearing entry points in the initial optimization pass on a cold start.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-router', 'react-router-dom', '@emotion/react'],
    },
    server: {
      host: 'localhost',
      port: 5173,
      cors: false,
      // The browser only ever talks to Vite; it forwards /api to Express. No CORS setup needed.
      proxy: {
        '/api': { target: `http://localhost:${apiPort}`, changeOrigin: true },
      },
    },
  };
});
