import './env';
import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { connectDb, closeDb } from './db';
import { seedIfEmpty } from './seed';
import { api } from './routes';
import { errorHandler } from './errors';
import { attachRealtime } from './realtime';
import { lanAddresses } from './lan';
import { UPLOAD_DIR } from './services';

const here = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT ?? 4000);
const WEB_DIST = path.resolve(here, '../../web/dist');

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '6mb' })); // review photos arrive as data URLs
app.use('/api', api);
app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '7d' }));
app.use(errorHandler);

// In demo/production mode the built React app is served from the same port.
if (existsSync(WEB_DIST)) {
  app.use(express.static(WEB_DIST, { index: false, maxAge: '1h' }));
  app.get(/^\/(?!api|uploads|socket\.io).*/, (_req, res) => res.sendFile(path.join(WEB_DIST, 'index.html')));
}

const server = createServer(app);
attachRealtime(server);

const uri = await connectDb();
await seedIfEmpty();

server.listen(PORT, '0.0.0.0', () => {
  const [ip] = lanAddresses();
  console.log(`\nDEMORESTO server on http://localhost:${PORT}  (db: ${uri})`);
  if (existsSync(WEB_DIST)) {
    console.log(`\n  Open on this laptop:        http://localhost:${PORT}`);
    if (ip) console.log(`  Phones on the same Wi-Fi:   http://${ip}:${PORT}   <- table QR codes point here`);
    console.log(`  Staff screens: /kitchen (PIN 1111) · /waiter (2222) · /owner (9999)\n`);
  }
});

const shutdown = async () => {
  server.close();
  await closeDb();
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
