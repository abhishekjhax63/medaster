import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { asyncHandler } from './http.js';

/**
 * Small alias so route modules read cleanly: `asHandler(async (req,res)=>...)`.
 * Delegates to asyncHandler for rejection safety.
 */
export function asHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>,
): RequestHandler {
  return asyncHandler(fn);
}
