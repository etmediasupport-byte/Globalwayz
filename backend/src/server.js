import { createServer } from 'node:http';
import { createApp } from './app.js';
import { disconnectDatabase } from './config/database.js';
import { env } from './config/env.js';
import { applyPendingMigrations } from './config/migrations.js';
import { createSocketServer } from './sockets/index.js';

const SHUTDOWN_TIMEOUT_MS = 10_000;

const httpServer = createServer(createApp());
const io = createSocketServer(httpServer);

httpServer.on('error', (error) => {
  console.error(`Failed to start the server: ${error.message}`);
  process.exit(1);
});

httpServer.listen(env.PORT, () => {
  console.log(`Globalwayz API listening on http://localhost:${env.PORT} (${env.NODE_ENV})`);
  if (env.isProduction) applyPendingMigrations();
});

let shuttingDown = false;

async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`${signal} received, shutting down`);
  setTimeout(() => process.exit(1), SHUTDOWN_TIMEOUT_MS).unref();

  try {
    await io.close(); // Also closes the HTTP server.
    await disconnectDatabase();
    process.exit(0);
  } catch (error) {
    console.error(error);
    process.exit(1);
  }
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
