import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { env } from './env.js';
import { apiRouter } from './routes.js';
import { streamRouter } from './modules/stream.js';
import { errorHandler, notFoundHandler } from './lib/http.js';
import { apiLimiter } from './middleware/rateLimit.js';
import { optionalAuth } from './middleware/auth.js';
import { logger } from './lib/logger.js';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(
    helmet({
      // API responses are JSON; CSP is enforced by the web app itself.
      contentSecurityPolicy: false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  app.use(
    cors({
      origin(origin, callback) {
        // Allow same-origin / non-browser clients (no Origin header).
        if (!origin) return callback(null, true);
        if (env.corsOrigins.includes(origin)) return callback(null, true);
        logger.warn('Blocked by CORS', { origin });
        return callback(null, false);
      },
      credentials: true,
    }),
  );

  // 10 MB limit accommodates base64-encoded prescription images.
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));

  // Simple request logging (structured).
  app.use((req, res, next) => {
    const start = Date.now();
    res.on('finish', () => {
      if (req.path.startsWith('/api/v1/stream')) return;
      logger.debug('http', {
        method: req.method,
        path: req.path,
        status: res.statusCode,
        ms: Date.now() - start,
      });
    });
    next();
  });

  app.get('/', (_req, res) => {
    res.json({
      ok: true,
      data: {
        name: 'MEDASTER API',
        version: '1.0.0',
        mode: env.mode,
        docs: '/api/v1/platform/status',
      },
    });
  });

  // SSE stream is mounted outside the JSON rate limiter so long-lived
  // connections are not counted as requests.
  app.use('/api/v1/stream', streamRouter);

  app.use('/api/v1', apiLimiter, optionalAuth, apiRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
