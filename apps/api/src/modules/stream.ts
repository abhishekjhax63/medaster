import { Router } from 'express';
import { asHandler } from '../lib/route.js';
import { attachSseClient, eventHub } from '../lib/events.js';

export const streamRouter = Router();

/**
 * Server-Sent Events endpoint for live bed availability, emergency and
 * blood-request updates. Clients (web dashboard, mobile) subscribe here.
 */
streamRouter.get(
  '/',
  asHandler(async (_req, res) => {
    const cleanup = attachSseClient(res);
    res.on('close', () => cleanup());
  }),
);

streamRouter.get('/status', (_req, res) => {
  res.json({ ok: true, data: { subscribers: eventHub.subscriberCount } });
});
