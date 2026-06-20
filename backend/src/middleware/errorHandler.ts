import { Request, Response, NextFunction } from 'express';
import { logger } from '../utils/logger';
import { sendError } from '../utils/response';

export class AppError extends Error {
  constructor(
    public message: string,
    public statusCode: number = 400,
    public isOperational = true
  ) {
    super(message);
    Object.setPrototypeOf(this, AppError.prototype);
  }
}

export function errorHandler(
  err: Error,
  req: Request,
  res: Response,
  _next: NextFunction
) {
  if (err instanceof AppError && err.isOperational) {
    return sendError(res, err.message, err.statusCode);
  }

  // Prisma unique constraint
  if ((err as { code?: string }).code === 'P2002') {
    return sendError(res, 'Cette valeur existe déjà', 409);
  }

  // Prisma record not found
  if ((err as { code?: string }).code === 'P2025') {
    return sendError(res, 'Ressource introuvable', 404);
  }

  logger.error('Unhandled error', { error: err.message, stack: err.stack, path: req.path });
  return sendError(res, 'Erreur serveur interne', 500);
}

export function notFound(req: Request, res: Response) {
  return sendError(res, `Route ${req.path} introuvable`, 404);
}
