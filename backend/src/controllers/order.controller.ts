import { Request, Response } from 'express';
import { prisma } from '../utils/prisma';
import { sendSuccess, sendError } from '../utils/response';
import { OrderStatus, PaymentMethod } from '@prisma/client';
import { io } from '../server';
import { initiatePayment } from '../services/payment.service';
import { sendOrderNotification } from '../services/notification.service';

export async function createOrder(req: Request, res: Response) {
  const {
    restaurantId, items, paymentMethod, addressId,
    specialInstr, promoCode, momoPhone,
  } = req.body;

  // Validate restaurant
  const restaurant = await prisma.restaurant.findUnique({
    where: { id: restaurantId },
    select: { id: true, isOpen: true, deliveryFee: true, minOrder: true, ownerId: true },
  });

  if (!restaurant) return sendError(res, 'Restaurant introuvable', 404);
  if (!restaurant.isOpen) return sendError(res, 'Ce restaurant est actuellement fermé', 400);

  // Validate & price items
  const menuItemIds = items.map((i: { menuItemId: string }) => i.menuItemId);
  const menuItems = await prisma.menuItem.findMany({
    where: { id: { in: menuItemIds }, restaurantId, isAvailable: true },
  });

  if (menuItems.length !== items.length) {
    return sendError(res, 'Un ou plusieurs plats sont indisponibles', 400);
  }

  const itemMap = Object.fromEntries(menuItems.map((m) => [m.id, m]));
  let subtotal = 0;
  const orderItems = items.map((item: { menuItemId: string; quantity: number; notes?: string }) => {
    const menuItem = itemMap[item.menuItemId];
    const itemSubtotal = menuItem.price * item.quantity;
    subtotal += itemSubtotal;
    return {
      menuItemId: item.menuItemId,
      quantity: item.quantity,
      unitPrice: menuItem.price,
      subtotal: itemSubtotal,
      notes: item.notes,
    };
  });

  if (subtotal < restaurant.minOrder) {
    return sendError(
      res,
      `Commande minimum: ${restaurant.minOrder.toLocaleString()} FCFA`,
      400
    );
  }

  // Promo code
  let discount = 0;
  if (promoCode) {
    const promo = await prisma.promoCode.findUnique({
      where: { code: promoCode.toUpperCase(), isActive: true },
    });
    if (promo && (!promo.expiresAt || promo.expiresAt > new Date())) {
      if (subtotal >= promo.minOrder) {
        if (!promo.maxUses || promo.usedCount < promo.maxUses) {
          discount = promo.isPercent
            ? Math.floor((subtotal * promo.discount) / 100)
            : promo.discount;
          await prisma.promoCode.update({
            where: { id: promo.id },
            data: { usedCount: { increment: 1 } },
          });
        }
      }
    }
  }

  const total = subtotal + restaurant.deliveryFee - discount;

  // Create order
  const order = await prisma.order.create({
    data: {
      customerId: req.user!.userId,
      restaurantId,
      addressId,
      paymentMethod: paymentMethod as PaymentMethod,
      subtotal,
      deliveryFee: restaurant.deliveryFee,
      discount,
      total,
      specialInstr,
      promoCode,
      estimatedTime: 45,
      items: { create: orderItems },
      payment: {
        create: {
          method: paymentMethod as PaymentMethod,
          amount: total,
          phoneNumber: momoPhone,
        },
      },
    },
    include: {
      items: { include: { menuItem: { select: { name: true, nameFr: true, imageUrl: true } } } },
      restaurant: { select: { name: true, phone: true } },
      address: true,
    },
  });

  // Initiate payment for MoMo
  if (paymentMethod !== 'CASH') {
    try {
      await initiatePayment(order.id, paymentMethod as PaymentMethod, momoPhone, total);
    } catch (err) {
      // Payment initiation failure doesn't block order creation
    }
  }

  // Notify restaurant owner via socket
  io.to(`restaurant:${restaurantId}`).emit('new_order', {
    orderId: order.id,
    total: order.total,
    itemCount: orderItems.length,
  });

  // Notify restaurant via SMS/push
  await sendOrderNotification(restaurant.ownerId, order.id, 'NEW_ORDER');

  return sendSuccess(res, order, 'Commande créée avec succès', 201);
}

export async function getOrder(req: Request, res: Response) {
  const { id } = req.params;

  const order = await prisma.order.findUnique({
    where: { id },
    include: {
      items: {
        include: { menuItem: { select: { name: true, nameFr: true, imageUrl: true } } },
      },
      restaurant: { select: { id: true, name: true, phone: true, whatsapp: true, logoUrl: true } },
      driver: {
        include: { user: { select: { name: true, phone: true } } },
      },
      address: true,
      payment: true,
      review: true,
    },
  });

  if (!order) return sendError(res, 'Commande introuvable', 404);

  // Ensure the user can see this order
  if (
    order.customerId !== req.user!.userId &&
    req.user!.role !== 'ADMIN' &&
    req.user!.role !== 'RESTAURANT_OWNER' &&
    req.user!.role !== 'DRIVER'
  ) {
    return sendError(res, 'Accès refusé', 403);
  }

  return sendSuccess(res, order);
}

export async function getMyOrders(req: Request, res: Response) {
  const { status, page = '1', limit = '10' } = req.query;
  const skip = (Number(page) - 1) * Number(limit);

  const where = {
    customerId: req.user!.userId,
    ...(status ? { status: String(status) as never } : {}),
  };

  const [orders, total] = await Promise.all([
    prisma.order.findMany({
      where,
      select: {
        id: true, status: true, total: true, createdAt: true, estimatedTime: true,
        restaurant: { select: { id: true, name: true, logoUrl: true } },
        items: { select: { quantity: true, menuItem: { select: { name: true, nameFr: true } } } },
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take: Number(limit),
    }),
    prisma.order.count({ where }),
  ]);

  return sendSuccess(res, { orders, total, page: Number(page) });
}

export async function updateOrderStatus(req: Request, res: Response) {
  const { id } = req.params;
  const { status } = req.body;

  const order = await prisma.order.findUnique({
    where: { id },
    include: { restaurant: { select: { ownerId: true } } },
  });

  if (!order) return sendError(res, 'Commande introuvable', 404);

  // Permission check
  const userId = req.user!.userId;
  const role = req.user!.role;
  const isOwner = order.restaurant.ownerId === userId;
  const isDriver = order.driverId === (await getDriverId(userId));

  if (!isOwner && !isDriver && role !== 'ADMIN') {
    return sendError(res, 'Accès refusé', 403);
  }

  const validTransitions: Record<string, OrderStatus[]> = {
    PENDING: ['CONFIRMED', 'CANCELLED'],
    CONFIRMED: ['PREPARING', 'CANCELLED'],
    PREPARING: ['READY_FOR_PICKUP'],
    READY_FOR_PICKUP: ['PICKED_UP'],
    PICKED_UP: ['DELIVERED'],
  };

  if (!validTransitions[order.status]?.includes(status as OrderStatus)) {
    return sendError(
      res,
      `Transition invalide: ${order.status} → ${status}`,
      400
    );
  }

  const timestamps: Record<string, Date | undefined> = {};
  if (status === 'CONFIRMED') timestamps.confirmedAt = new Date();
  if (status === 'PICKED_UP') timestamps.pickedUpAt = new Date();
  if (status === 'DELIVERED') timestamps.deliveredAt = new Date();

  const updated = await prisma.order.update({
    where: { id },
    data: { status: status as OrderStatus, ...timestamps },
  });

  // Mark payment success on delivery for cash orders
  if (status === 'DELIVERED' && order.paymentMethod === 'CASH') {
    await prisma.payment.update({
      where: { orderId: id },
      data: { status: 'SUCCESS', completedAt: new Date() },
    });
  }

  // Update restaurant order count
  if (status === 'DELIVERED') {
    await prisma.restaurant.update({
      where: { id: order.restaurantId },
      data: { totalOrders: { increment: 1 } },
    });
  }

  // Real-time update to customer
  io.to(`order:${id}`).emit('order_status_update', { orderId: id, status });
  await sendOrderNotification(order.customerId, id, `ORDER_${status}`);

  return sendSuccess(res, updated, 'Statut mis à jour');
}

export async function cancelOrder(req: Request, res: Response) {
  const { id } = req.params;
  const { reason } = req.body;

  const order = await prisma.order.findUnique({ where: { id } });
  if (!order) return sendError(res, 'Commande introuvable', 404);
  if (order.customerId !== req.user!.userId) return sendError(res, 'Accès refusé', 403);

  const cancellableStatuses: OrderStatus[] = ['PENDING', 'CONFIRMED'];
  if (!cancellableStatuses.includes(order.status)) {
    return sendError(res, 'Cette commande ne peut plus être annulée', 400);
  }

  await prisma.order.update({
    where: { id },
    data: { status: 'CANCELLED', cancelReason: reason },
  });

  io.to(`order:${id}`).emit('order_status_update', { orderId: id, status: 'CANCELLED' });
  await sendOrderNotification(order.restaurantId, id, 'ORDER_CANCELLED');

  return sendSuccess(res, null, 'Commande annulée');
}

export async function submitReview(req: Request, res: Response) {
  const { id } = req.params;
  const { foodRating, deliveryRating, comment } = req.body;

  const order = await prisma.order.findUnique({
    where: { id, customerId: req.user!.userId, status: 'DELIVERED' },
    include: { review: true },
  });

  if (!order) return sendError(res, 'Commande introuvable ou non livrable', 404);
  if (order.review) return sendError(res, 'Vous avez déjà noté cette commande', 409);

  const review = await prisma.review.create({
    data: {
      orderId: id,
      customerId: req.user!.userId,
      restaurantId: order.restaurantId,
      foodRating,
      deliveryRating,
      comment,
    },
  });

  // Recalculate restaurant rating
  const { _avg } = await prisma.review.aggregate({
    where: { restaurantId: order.restaurantId },
    _avg: { foodRating: true },
  });

  await prisma.restaurant.update({
    where: { id: order.restaurantId },
    data: { rating: _avg.foodRating || 0 },
  });

  return sendSuccess(res, review, 'Avis soumis. Merci !', 201);
}

async function getDriverId(userId: string) {
  const driver = await prisma.driver.findUnique({ where: { userId }, select: { id: true } });
  return driver?.id;
}
