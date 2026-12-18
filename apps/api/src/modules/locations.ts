import { Router } from 'express';
import { z } from 'zod';
import { asHandler } from '../lib/route.js';
import { ok, parseOrThrow } from '../lib/http.js';
import { badRequest } from '../lib/errors.js';
import { locationProvider } from '../providers/location.js';

export const locationsRouter = Router();

const searchSchema = z.object({
  text: z.string().trim().min(2).max(200),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
  limit: z.coerce.number().int().min(1).max(20).default(6),
});

locationsRouter.get(
  '/search',
  asHandler(async (req, res) => {
    const q = parseOrThrow(searchSchema, req.query);
    const near = q.lat !== undefined && q.lng !== undefined ? { lat: q.lat, lng: q.lng } : undefined;
    const results = await locationProvider.autocomplete(q.text, near, q.limit);
    ok(res, results, { provider: locationProvider.name });
  }),
);

const reverseSchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
});

locationsRouter.get(
  '/reverse',
  asHandler(async (req, res) => {
    const q = parseOrThrow(reverseSchema, req.query);
    const result = await locationProvider.reverse({ lat: q.lat, lng: q.lng });
    ok(res, result, { provider: locationProvider.name });
  }),
);

const nearbySchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  categories: z.string().default('healthcare.hospital,healthcare.clinic_or_praxis'),
  radiusKm: z.coerce.number().min(1).max(100).default(10),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

locationsRouter.get(
  '/nearby',
  asHandler(async (req, res) => {
    const q = parseOrThrow(nearbySchema, req.query);
    const places = await locationProvider.placesNearby(
      { lat: q.lat, lng: q.lng },
      q.categories.split(',').map((c) => c.trim()).filter(Boolean),
      q.radiusKm * 1000,
      q.limit,
    );
    ok(res, places, { provider: locationProvider.name });
  }),
);

const routeSchema = z.object({
  fromLat: z.coerce.number(),
  fromLng: z.coerce.number(),
  toLat: z.coerce.number(),
  toLng: z.coerce.number(),
  mode: z.enum(['drive', 'walk', 'bicycle']).default('drive'),
});

locationsRouter.get(
  '/route',
  asHandler(async (req, res) => {
    const q = parseOrThrow(routeSchema, req.query);
    const route = await locationProvider.route(
      { lat: q.fromLat, lng: q.fromLng },
      { lat: q.toLat, lng: q.toLng },
      q.mode,
    );
    if (!route) throw badRequest('Routing is not available with the configured provider.');
    ok(res, route, { provider: locationProvider.name });
  }),
);
