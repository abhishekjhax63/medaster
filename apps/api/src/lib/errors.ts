/** Application error with an HTTP status and a stable machine-readable code. */
export class AppError extends Error {
  readonly statusCode: number;
  readonly code: string;
  readonly details?: unknown;
  readonly expose: boolean;

  constructor(code: string, message: string, statusCode = 400, details?: unknown) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
    this.expose = statusCode < 500;
  }
}

export const badRequest = (message: string, details?: unknown) =>
  new AppError('BAD_REQUEST', message, 400, details);
export const unauthorized = (message = 'Authentication required') =>
  new AppError('UNAUTHORIZED', message, 401);
export const forbidden = (message = 'You do not have permission to perform this action') =>
  new AppError('FORBIDDEN', message, 403);
export const notFound = (message = 'Resource not found') => new AppError('NOT_FOUND', message, 404);
export const conflict = (message: string, details?: unknown) =>
  new AppError('CONFLICT', message, 409, details);
export const unprocessable = (message: string, details?: unknown) =>
  new AppError('VALIDATION_ERROR', message, 422, details);
export const serviceUnavailable = (message: string, details?: unknown) =>
  new AppError('SERVICE_UNAVAILABLE', message, 503, details);
