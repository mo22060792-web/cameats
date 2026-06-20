import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth';
import { prisma } from '../utils/prisma';
import { sendSuccess } from '../utils/response';

const router = Router();

router.use(authenticate, authorize('ADMIN'));

router.get('/stats', async (_req, res) => {
  const [
    totalUsers, totalRestaurants, totalOrders, totalDrivers,
    pendingOrders, revenue,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.restaurant.count(),
    prisma.order.count(),
    prisma.driver.count(),
    prisma.order.count({ where: { status: 'PENDING' } }),
    prisma.payment.aggregate({
      where: { status: 'SUCCESS' },
      _sum: { amount: true },
    }),
  ]);

  return sendSuccess(res, {
    totalUsers, totalRestaurants, totalOrders, totalDrivers,
    pendingOrders,
    totalRevenue: revenue._sum.amount || 0,
  });
});

router.get('/restaurants/pending', async (_req, res) => {
  const restaurants = await prisma.restaurant.findMany({
    where: { isVerified: false },
    include: { owner: { select: { name: true, phone: true, email: true } } },
  });
  return sendSuccess(res, restaurants);
});

router.patch('/restaurants/:id/verify', async (req, res) => {
  const restaurant = await prisma.restaurant.update({
    where: { id: req.params.id },
    data: { isVerified: true },
  });
  return sendSuccess(res, restaurant, 'Restaurant vérifié');
});

router.get('/orders', async (req, res) => {
  const { status, city } = req.query;
  const orders = await prisma.order.findMany({
    where: {
      ...(status ? { status: String(status) as never } : {}),
    },
    include: {
      customer: { select: { name: true, phone: true } },
      restaurant: { select: { name: true, city: true } },
      driver: { include: { user: { select: { name: true } } } },
    },
    orderBy: { createdAt: 'desc' },
    take: 100,
  });
  return sendSuccess(res, orders);
});

router.patch('/drivers/:id/verify', async (req, res) => {
  const driver = await prisma.driver.update({
    where: { id: req.params.id },
    data: { isVerified: true },
  });
  return sendSuccess(res, driver, 'Livreur vérifié');
});

export default router;
