import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth';
import { prisma } from '../utils/prisma';
import { sendSuccess, sendError } from '../utils/response';
import { io } from '../server';

const router = Router();

router.post('/register', authenticate, async (req, res) => {
  const existing = await prisma.driver.findUnique({ where: { userId: req.user!.userId } });
  if (existing) return sendError(res, 'Vous êtes déjà enregistré comme livreur', 409);

  const driver = await prisma.driver.create({
    data: { userId: req.user!.userId, ...req.body },
  });
  return sendSuccess(res, driver, 'Profil livreur créé', 201);
});

router.get('/available-orders', authenticate, authorize('DRIVER'), async (req, res) => {
  const orders = await prisma.order.findMany({
    where: { status: 'READY_FOR_PICKUP', driverId: null },
    include: {
      restaurant: { select: { name: true, quartier: true, landmark: true, city: true } },
      address: { select: { quartier: true, landmark: true, city: true } },
    },
    orderBy: { createdAt: 'asc' },
  });
  return sendSuccess(res, orders);
});

router.post('/accept-order/:orderId', authenticate, authorize('DRIVER'), async (req, res) => {
  const { orderId } = req.params;

  const driver = await prisma.driver.findUnique({ where: { userId: req.user!.userId } });
  if (!driver) return sendError(res, 'Profil livreur introuvable', 404);
  if (!driver.isAvailable) return sendError(res, 'Vous n\'êtes pas disponible', 400);

  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) return sendError(res, 'Commande introuvable', 404);
  if (order.driverId) return sendError(res, 'Commande déjà prise en charge', 409);
  if (order.status !== 'READY_FOR_PICKUP') return sendError(res, 'Commande non disponible', 400);

  const updated = await prisma.order.update({
    where: { id: orderId },
    data: { driverId: driver.id },
  });

  io.to(`order:${orderId}`).emit('driver_assigned', { driverId: driver.id });

  return sendSuccess(res, updated, 'Commande acceptée');
});

router.patch('/location', authenticate, authorize('DRIVER'), async (req, res) => {
  const { latitude, longitude } = req.body;

  const driver = await prisma.driver.update({
    where: { userId: req.user!.userId },
    data: { currentLat: latitude, currentLng: longitude },
  });

  // Emit location to any active order rooms this driver is on
  const activeOrder = await prisma.order.findFirst({
    where: { driverId: driver.id, status: 'PICKED_UP' },
    select: { id: true },
  });

  if (activeOrder) {
    io.to(`order:${activeOrder.id}`).emit('driver_location', { latitude, longitude });
  }

  return sendSuccess(res, { latitude, longitude });
});

router.patch('/availability', authenticate, authorize('DRIVER'), async (req, res) => {
  const { isAvailable } = req.body;
  const driver = await prisma.driver.update({
    where: { userId: req.user!.userId },
    data: { isAvailable },
  });
  return sendSuccess(res, { isAvailable: driver.isAvailable });
});

export default router;
