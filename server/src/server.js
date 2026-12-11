import http from 'http';
import { env } from './config/env.js';
import { connectDB, disconnectDB } from './config/db.js';
import { createApp } from './app.js';
import { initSocketIO } from './socket/index.js';

async function startServer() {
  await connectDB(env.mongodbUri);
  console.log(`[DB] Connected to MongoDB`);

  const app = createApp();
  const httpServer = http.createServer(app);
  initSocketIO(httpServer);

  httpServer.listen(env.port, () => {
    console.log(`[Server] TaskSync API & Socket.IO listening on port ${env.port}`);
  });

  const shutdown = async (signal) => {
    console.log(`\n[Server] Received ${signal}. Shutting down gracefully...`);
    httpServer.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startServer().catch((err) => {
  console.error('[Startup Error]', err);
  process.exit(1);
});
