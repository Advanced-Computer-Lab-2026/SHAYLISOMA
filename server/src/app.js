import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import cookieParser from 'cookie-parser';
import express from 'express';
import { env } from './config/env.js';
import './models/index.js'; // register every model before any populate()
import { clearAuthCache } from './middleware/auth.js';
import { compressResponses } from './middleware/compression.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import apiRoutes from './routes/index.js';

// The built React app (`npm run build` writes it to client/dist)
const clientDist = fileURLToPath(new URL('../../client/dist/', import.meta.url));

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.use(
    express.json({
      limit: '1mb',
      verify(req, _res, buffer) {
        // REQ-91: signature verification must use the original Stripe bytes.
        if (req.originalUrl.split('?')[0] === '/api/extra-hours-payments/stripe-webhook')
          req.stripeRawBody = Buffer.from(buffer);
      },
    }),
  );
  app.use(cookieParser());
  app.use(compressResponses);
  app.use((req, _res, next) => {
    if (req.method !== 'GET') clearAuthCache();
    next();
  });

  app.use('/api', apiRoutes);
  app.use('/api', notFoundHandler);

  // Final build (`npm start`): this server also hands out the React app, so everything runs on
  // one address. Hashed files in /assets never change; index.html is re-checked on every visit.
  if (env.isProduction && existsSync(clientDist)) {
    app.use('/assets', express.static(`${clientDist}assets`, { immutable: true, maxAge: '1y' }));
    app.use(express.static(clientDist, { index: false }));
    // React Router owns every other path (/students/123 on reload): send the page and let it route
    app.get('/{*path}', (req, res) => {
      res.set('Cache-Control', 'no-cache').sendFile(`${clientDist}index.html`);
    });
  }

  app.use(errorHandler);
  return app;
}
