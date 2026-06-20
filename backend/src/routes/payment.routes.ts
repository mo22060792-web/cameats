import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import { verifyMtnPayment, handleOrangeWebhook } from '../services/payment.service';
import { sendSuccess, sendError } from '../utils/response';
import { prisma } from '../utils/prisma';
import { io } from '../server';

const router = Router();

// Poll payment status (customer polls after MoMo prompt)
router.get('/status/:orderId', authenticate, async (req, res) => {
  const { orderId } = req.params;

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: { customerId: true, paymentMethod: true, paymentStatus: true },
  });

  if (!order) return sendError(res, 'Commande introuvable', 404);
  if (order.customerId !== req.user!.userId) return sendError(res, 'Accès refusé', 403);

  if (order.paymentStatus === 'SUCCESS') {
    return sendSuccess(res, { status: 'SUCCESS' });
  }

  if (order.paymentMethod === 'MTN_MOMO') {
    const status = await verifyMtnPayment(orderId);
    if (status === 'SUCCESS') {
      io.to(`order:${orderId}`).emit('payment_confirmed', { orderId });
    }
    return sendSuccess(res, { status });
  }

  return sendSuccess(res, { status: order.paymentStatus });
});

// Orange Money webhook
router.post('/webhook/orange', async (req, res) => {
  await handleOrangeWebhook(req.body);
  return res.status(200).json({ received: true });
});

export default router;
