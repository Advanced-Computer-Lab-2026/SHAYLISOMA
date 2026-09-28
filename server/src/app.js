import cookieParser from 'cookie-parser';
import express from 'express';
import './models/index.js'; // register every model before any populate()
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import apiRoutes from './routes/index.js';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  app.use('/api', apiRoutes);
  app.use('/api', notFoundHandler);

  app.use(errorHandler);
  return app;
}
