// `npm start` (from the root): the final build. Production mode turns off the developer helpers:
// per-tab sessions, the demo-password menu, the design-system page and detailed 500 errors.
// Set before anything reads server/.env, so a NODE_ENV in that file can't override it.
process.env.NODE_ENV = 'production';
await import('./server.js');
