import { Request, Response } from 'express';
import { prisma } from '../utils/prisma';
import { sendSuccess, sendError, sendPaginated } from '../utils/response';

export async function listRestaurants(req: Request, res: Response) {
  const { city = 'Douala', zone, search, page = '1', limit = '20' } = req.query;
  const skip = (Number(page) - 1) * Number(limit);

  const where = {
    isVerified: true,
    city: String(city),
    ...(zone ? { deliveryZone: String(zone) as never } : {}),
    ...(search
      ? {
          OR: [
            { name: { contains: String(search), mode: 'insensitive' as const } },
            { nameFr: { contains: String(search), mode: 'insensitive' as const } },
          ],
        }
      : {}),
  };

  const [restaurants, total] = await Promise.all([
    prisma.restaurant.findMany({
      where,
      select: {
        id: true, name: true, nameFr: true, logoUrl: true, bannerUrl: true,
        quartier: true, landmark: true, city: true, isOpen: true,
        deliveryFee: true, minOrder: true, avgDeliveryTime: true,
        rating: true, totalOrders: true,
        categories: { select: { id: true, name: true, nameFr: true }, where: { isActive: true } },
      },
      orderBy: [{ isOpen: 'desc' }, { rating: 'desc' }],
      skip,
      take: Number(limit),
    }),
    prisma.restaurant.count({ where }),
  ]);

  return sendPaginated(res, restaurants, total, Number(page), Number(limit));
}

export async function getRestaurant(req: Request, res: Response) {
  const { id } = req.params;

  const restaurant = await prisma.restaurant.findUnique({
    where: { id },
    include: {
      categories: {
        where: { isActive: true },
        orderBy: { sortOrder: 'asc' },
        include: {
          menuItems: {
            where: { isAvailable: true },
            orderBy: { isPopular: 'desc' },
          },
        },
      },
    },
  });

  if (!restaurant) return sendError(res, 'Restaurant introuvable', 404);
  return sendSuccess(res, restaurant);
}

export async function createRestaurant(req: Request, res: Response) {
  const {
    name, nameFr, description, descriptionFr,
    phone, whatsapp, quartier, landmark, city,
    latitude, longitude, deliveryFee, minOrder, openHours,
  } = req.body;

  const existing = await prisma.restaurant.findUnique({ where: { ownerId: req.user!.userId } });
  if (existing) {
    return sendError(res, 'Vous avez déjà un restaurant enregistré', 409);
  }

  const restaurant = await prisma.restaurant.create({
    data: {
      ownerId: req.user!.userId,
      name, nameFr, description, descriptionFr,
      phone, whatsapp, quartier, landmark,
      city: city || 'Douala',
      latitude, longitude,
      deliveryFee: deliveryFee || 500,
      minOrder: minOrder || 1000,
      openHours,
    },
  });

  return sendSuccess(res, restaurant, 'Restaurant créé avec succès', 201);
}

export async function updateRestaurant(req: Request, res: Response) {
  const { id } = req.params;

  const restaurant = await prisma.restaurant.findUnique({ where: { id } });
  if (!restaurant || restaurant.ownerId !== req.user!.userId) {
    return sendError(res, 'Restaurant introuvable ou accès refusé', 403);
  }

  const updated = await prisma.restaurant.update({
    where: { id },
    data: req.body,
  });

  return sendSuccess(res, updated, 'Restaurant mis à jour');
}

export async function toggleOpen(req: Request, res: Response) {
  const restaurant = await prisma.restaurant.findUnique({
    where: { ownerId: req.user!.userId },
  });

  if (!restaurant) return sendError(res, 'Restaurant introuvable', 404);

  const updated = await prisma.restaurant.update({
    where: { id: restaurant.id },
    data: { isOpen: !restaurant.isOpen },
  });

  return sendSuccess(
    res,
    { isOpen: updated.isOpen },
    updated.isOpen ? 'Restaurant ouvert' : 'Restaurant fermé'
  );
}

// Menu Items
export async function addMenuItem(req: Request, res: Response) {
  const restaurant = await prisma.restaurant.findUnique({
    where: { ownerId: req.user!.userId },
  });
  if (!restaurant) return sendError(res, 'Restaurant introuvable', 404);

  const item = await prisma.menuItem.create({
    data: { ...req.body, restaurantId: restaurant.id },
  });

  return sendSuccess(res, item, 'Plat ajouté', 201);
}

export async function updateMenuItem(req: Request, res: Response) {
  const { itemId } = req.params;
  const restaurant = await prisma.restaurant.findUnique({
    where: { ownerId: req.user!.userId },
  });

  const item = await prisma.menuItem.findUnique({ where: { id: itemId } });
  if (!item || item.restaurantId !== restaurant?.id) {
    return sendError(res, 'Plat introuvable ou accès refusé', 403);
  }

  const updated = await prisma.menuItem.update({ where: { id: itemId }, data: req.body });
  return sendSuccess(res, updated, 'Plat mis à jour');
}

export async function deleteMenuItem(req: Request, res: Response) {
  const { itemId } = req.params;
  const restaurant = await prisma.restaurant.findUnique({
    where: { ownerId: req.user!.userId },
  });

  const item = await prisma.menuItem.findUnique({ where: { id: itemId } });
  if (!item || item.restaurantId !== restaurant?.id) {
    return sendError(res, 'Plat introuvable ou accès refusé', 403);
  }

  await prisma.menuItem.delete({ where: { id: itemId } });
  return sendSuccess(res, null, 'Plat supprimé');
}

export async function addCategory(req: Request, res: Response) {
  const restaurant = await prisma.restaurant.findUnique({
    where: { ownerId: req.user!.userId },
  });
  if (!restaurant) return sendError(res, 'Restaurant introuvable', 404);

  const category = await prisma.category.create({
    data: { ...req.body, restaurantId: restaurant.id },
  });

  return sendSuccess(res, category, 'Catégorie ajoutée', 201);
}

export async function getRestaurantOrders(req: Request, res: Response) {
  const restaurant = await prisma.restaurant.findUnique({
    where: { ownerId: req.user!.userId },
  });
  if (!restaurant) return sendError(res, 'Restaurant introuvable', 404);

  const { status, page = '1', limit = '20' } = req.query;
  const skip = (Number(page) - 1) * Number(limit);

  const where = {
    restaurantId: restaurant.id,
    ...(status ? { status: String(status) as never } : {}),
  };

  const [orders, total] = await Promise.all([
    prisma.order.findMany({
      where,
      include: {
        customer: { select: { name: true, phone: true } },
        items: { include: { menuItem: { select: { name: true, nameFr: true } } } },
        address: true,
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take: Number(limit),
    }),
    prisma.order.count({ where }),
  ]);

  return sendPaginated(res, orders, total, Number(page), Number(limit));
}
