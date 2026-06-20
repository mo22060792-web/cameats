import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config';
import { prisma } from '../utils/prisma';
import { sendError } from '../utils/response';
import { UserRole } from '@prisma/client';

export interface AuthPayload {
  userId: string;
  role: UserRole;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthPayload;
    }
  }
}

export async function authenticate(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    return sendError(res, 'Token d\'authentification manquant', 401);
  }

  const token = authHeader.slice(7);
  try {
    const payload = jwt.verify(token, config.JWT_SECRET) as AuthPayload;

    const session = await prisma.session.findUnique({
      where: { token },
      include: { user: { select: { isActive: true } } },
    });

    if (!session || session.expiresAt < new Date() || !session.user.isActive) {
      return sendError(res, 'Session expirée. Veuillez vous reconnecter.', 401);
    }

    req.user = payload;
    return next();
  } catch {
    return sendError(res, 'Token invalide', 401);
  }
}

export function authorize(...roles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) return sendError(res, 'Non authentifié', 401);
    if (!roles.includes(req.user.role)) {
      return sendError(res, 'Accès refusé', 403);
    }
    return next();
  };
}
