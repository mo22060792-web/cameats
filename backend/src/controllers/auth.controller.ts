import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '../utils/prisma';
import { config } from '../config';
import { sendSuccess, sendError } from '../utils/response';
import { AppError } from '../middleware/errorHandler';
import { UserRole } from '@prisma/client';
import { addDays } from '../utils/date';

function generateToken(userId: string, role: UserRole) {
  return jwt.sign({ userId, role }, config.JWT_SECRET, {
    expiresIn: config.JWT_EXPIRES_IN,
  });
}

export async function register(req: Request, res: Response) {
  const { phone, name, email, password, role = 'CUSTOMER', preferredLang = 'fr' } = req.body;

  const existing = await prisma.user.findUnique({ where: { phone } });
  if (existing) {
    return sendError(res, 'Ce numéro de téléphone est déjà utilisé', 409);
  }

  const passwordHash = await bcrypt.hash(password, config.BCRYPT_ROUNDS);

  const user = await prisma.user.create({
    data: { phone, name, email, passwordHash, role, preferredLang },
    select: { id: true, phone: true, name: true, email: true, role: true, preferredLang: true },
  });

  const token = generateToken(user.id, user.role as UserRole);
  await prisma.session.create({
    data: {
      userId: user.id,
      token,
      expiresAt: addDays(new Date(), 7),
    },
  });

  return sendSuccess(res, { user, token }, 'Inscription réussie', 201);
}

export async function login(req: Request, res: Response) {
  const { phone, password } = req.body;

  const user = await prisma.user.findUnique({
    where: { phone },
    select: {
      id: true, phone: true, name: true, email: true,
      role: true, passwordHash: true, isActive: true, preferredLang: true, avatarUrl: true,
    },
  });

  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return sendError(res, 'Numéro de téléphone ou mot de passe incorrect', 401);
  }

  if (!user.isActive) {
    return sendError(res, 'Compte désactivé. Contactez le support.', 403);
  }

  const token = generateToken(user.id, user.role as UserRole);
  await prisma.session.create({
    data: { userId: user.id, token, expiresAt: addDays(new Date(), 7) },
  });

  const { passwordHash: _, ...userWithoutPassword } = user;
  return sendSuccess(res, { user: userWithoutPassword, token }, 'Connexion réussie');
}

export async function logout(req: Request, res: Response) {
  const token = req.headers.authorization?.slice(7);
  if (token) {
    await prisma.session.deleteMany({ where: { token } });
  }
  return sendSuccess(res, null, 'Déconnexion réussie');
}

export async function getMe(req: Request, res: Response) {
  const user = await prisma.user.findUnique({
    where: { id: req.user!.userId },
    select: {
      id: true, phone: true, name: true, email: true, role: true,
      avatarUrl: true, preferredLang: true, createdAt: true,
      addresses: true,
      restaurant: { select: { id: true, name: true, isOpen: true, isVerified: true } },
      driverProfile: { select: { id: true, isAvailable: true, isVerified: true, rating: true } },
    },
  });

  if (!user) return sendError(res, 'Utilisateur introuvable', 404);
  return sendSuccess(res, user);
}

export async function updateProfile(req: Request, res: Response) {
  const { name, email, preferredLang, avatarUrl } = req.body;

  const user = await prisma.user.update({
    where: { id: req.user!.userId },
    data: { name, email, preferredLang, avatarUrl },
    select: { id: true, name: true, email: true, preferredLang: true, avatarUrl: true },
  });

  return sendSuccess(res, user, 'Profil mis à jour');
}

export async function changePassword(req: Request, res: Response) {
  const { currentPassword, newPassword } = req.body;

  const user = await prisma.user.findUnique({
    where: { id: req.user!.userId },
    select: { passwordHash: true },
  });

  if (!user || !(await bcrypt.compare(currentPassword, user.passwordHash))) {
    return sendError(res, 'Mot de passe actuel incorrect', 401);
  }

  const passwordHash = await bcrypt.hash(newPassword, config.BCRYPT_ROUNDS);
  await prisma.user.update({ where: { id: req.user!.userId }, data: { passwordHash } });
  await prisma.session.deleteMany({ where: { userId: req.user!.userId } });

  return sendSuccess(res, null, 'Mot de passe modifié. Veuillez vous reconnecter.');
}
