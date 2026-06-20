import { prisma } from '../utils/prisma';
import { logger } from '../utils/logger';
import { config } from '../config';

const ORDER_MESSAGES: Record<string, { fr: string; en: string }> = {
  NEW_ORDER: {
    fr: 'Nouvelle commande reçue !',
    en: 'New order received!',
  },
  ORDER_CONFIRMED: {
    fr: 'Votre commande a été confirmée.',
    en: 'Your order has been confirmed.',
  },
  ORDER_PREPARING: {
    fr: 'Le restaurant prépare votre commande.',
    en: 'The restaurant is preparing your order.',
  },
  ORDER_READY_FOR_PICKUP: {
    fr: 'Votre commande est prête pour la livraison.',
    en: 'Your order is ready for pickup.',
  },
  ORDER_PICKED_UP: {
    fr: 'Votre commande est en route !',
    en: 'Your order is on the way!',
  },
  ORDER_DELIVERED: {
    fr: 'Commande livrée ! Bon appétit !',
    en: 'Order delivered! Enjoy your meal!',
  },
  ORDER_CANCELLED: {
    fr: 'Votre commande a été annulée.',
    en: 'Your order has been cancelled.',
  },
};

export async function sendOrderNotification(
  userId: string,
  orderId: string,
  type: string
): Promise<void> {
  try {
    const msg = ORDER_MESSAGES[type];
    if (!msg) return;

    await prisma.notification.create({
      data: {
        userId,
        title: 'CamEats',
        titleFr: 'CamEats',
        body: msg.en,
        bodyFr: msg.fr,
        type: 'order_update',
        data: { orderId },
      },
    });

    // SMS via Twilio (for critical notifications)
    if (['ORDER_DELIVERED', 'ORDER_CANCELLED', 'NEW_ORDER'].includes(type)) {
      await sendSms(userId, msg);
    }
  } catch (err) {
    logger.error('Notification failed', { userId, orderId, type, error: err });
  }
}

async function sendSms(userId: string, msg: { fr: string; en: string }) {
  if (!config.TWILIO_ACCOUNT_SID) return;

  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { phone: true, preferredLang: true },
    });
    if (!user) return;

    const text = user.preferredLang === 'fr' ? msg.fr : msg.en;

    // Dynamic import to avoid crash if twilio not configured
    const twilio = await import('twilio');
    const client = twilio.default(config.TWILIO_ACCOUNT_SID, config.TWILIO_AUTH_TOKEN);

    await client.messages.create({
      body: `CamEats: ${text}`,
      from: config.TWILIO_PHONE_NUMBER,
      to: user.phone,
    });
  } catch (err) {
    logger.warn('SMS failed', { error: err });
  }
}
