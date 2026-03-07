import express from 'express';
import cors from 'cors';
import { getRouter } from 'stremio-addon-sdk';
import { builder } from './addon';
import { handleLogin, handleCallback } from './auth/oauth';
import { extractConfigId } from './auth/middleware';
import { config } from './config';
import { logger } from './utils/logger';
import { initDatabase } from './services/anime-mappings';

// Initialize anime mappings database
initDatabase();

const app = express();

// Enable CORS for Stremio Web (web.stremio.com)
app.use(cors({
  origin: '*',
  credentials: true
}));

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// OAuth routes
app.get('/auth/login', handleLogin);
app.get('/auth/callback', handleCallback);

// Mount Stremio addon routes under /:configId path
// The extractConfigId middleware runs first to validate auth, then Stremio SDK handles the rest
app.use('/:configId', extractConfigId, getRouter(builder.getInterface()));

// Error handler
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  logger.error('Unhandled error:', err);

  const statusCode = err.statusCode || 500;
  res.status(statusCode).json({
    error: err.message || 'Internal server error'
  });
});

const port = config.server.port;

app.listen(port, () => {
  logger.info(`
╔═══════════════════════════════════════════════════════════╗
║                                                           ║
║   AnimeCatalogue for Anilist - Stremio Addon             ║
║   ClientID: ${config.anilist.clientId}                                                        ║
║   Server running on: ${config.server.baseUrl.padEnd(31)} ║
║                                                           ║
║   To authenticate:                                        ║
║   → Open ${config.server.baseUrl}/auth/login${' '.repeat(14)} ║
║                                                           ║
╚═══════════════════════════════════════════════════════════╝
  `);
});
