import { PaymentMethod } from '@prisma/client';
import { prisma } from '../utils/prisma';
import { config } from '../config';
import { logger } from '../utils/logger';
import { v4 as uuidv4 } from 'uuid';

// ─── MTN Mobile Money ────────────────────────────────────────────────

async function getMtnAccessToken(): Promise<string> {
  const credentials = Buffer.from(
    `${config.MTN_MOMO_API_USER}:${config.MTN_MOMO_API_KEY}`
  ).toString('base64');

  const res = await fetch(
    `${config.MTN_MOMO_BASE_URL}/collection/token/`,
    {
      method: 'POST',
      headers: {
        Authorization: `Basic ${credentials}`,
        'Ocp-Apim-Subscription-Key': config.MTN_MOMO_SUBSCRIPTION_KEY || '',
      },
    }
  );

  if (!res.ok) throw new Error(`MTN token error: ${res.status}`);
  const data = (await res.json()) as { access_token: string };
  return data.access_token;
}

async function requestMtnPayment(
  phone: string,
  amount: number,
  orderId: string,
  externalRef: string
): Promise<string> {
  const token = await getMtnAccessToken();

  const res = await fetch(
    `${config.MTN_MOMO_BASE_URL}/collection/v1_0/requesttopay`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'X-Reference-Id': externalRef,
        'X-Target-Environment': config.MTN_MOMO_TARGET_ENV,
        'Ocp-Apim-Subscription-Key': config.MTN_MOMO_SUBSCRIPTION_KEY || '',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: String(amount),
        currency: 'XAF',
        externalId: orderId,
        payer: { partyIdType: 'MSISDN', partyId: phone.replace('+', '') },
        payerMessage: `Paiement CamEats - Commande #${orderId.slice(-6)}`,
        payeeNote: `CamEats Order ${orderId}`,
      }),
    }
  );

  if (res.status !== 202) {
    const text = await res.text();
    throw new Error(`MTN payment request failed: ${res.status} ${text}`);
  }

  return externalRef;
}

async function checkMtnPaymentStatus(externalRef: string): Promise<string> {
  const token = await getMtnAccessToken();

  const res = await fetch(
    `${config.MTN_MOMO_BASE_URL}/collection/v1_0/requesttopay/${externalRef}`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
        'X-Target-Environment': config.MTN_MOMO_TARGET_ENV,
        'Ocp-Apim-Subscription-Key': config.MTN_MOMO_SUBSCRIPTION_KEY || '',
      },
    }
  );

  if (!res.ok) throw new Error(`MTN status check failed: ${res.status}`);
  const data = (await res.json()) as { status: string };
  return data.status; // PENDING | SUCCESSFUL | FAILED
}

// ─── Orange Money ────────────────────────────────────────────────────

async function getOrangeAccessToken(): Promise<string> {
  const credentials = Buffer.from(
    `${config.ORANGE_MONEY_CLIENT_ID}:${config.ORANGE_MONEY_CLIENT_SECRET}`
  ).toString('base64');

  const res = await fetch('https://api.orange.com/oauth/v3/token', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${credentials}`,
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json',
    },
    body: 'grant_type=client_credentials',
  });

  if (!res.ok) throw new Error(`Orange token error: ${res.status}`);
  const data = (await res.json()) as { access_token: string };
  return data.access_token;
}

async function requestOrangePayment(
  phone: string,
  amount: number,
  orderId: string
): Promise<string> {
  const token = await getOrangeAccessToken();

  const res = await fetch(
    `${config.ORANGE_MONEY_BASE_URL}/webpayment`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        merchant_key: config.ORANGE_MONEY_CLIENT_ID,
        currency: 'XAF',
        order_id: orderId,
        amount,
        return_url: `${config.FRONTEND_URL}/orders/${orderId}?payment=success`,
        cancel_url: `${config.FRONTEND_URL}/orders/${orderId}?payment=cancelled`,
        notif_url: `${config.FRONTEND_URL}/api/webhooks/orange-money`,
        lang: 'fr',
        reference: orderId,
      }),
    }
  );

  if (!res.ok) throw new Error(`Orange payment failed: ${res.status}`);
  const data = (await res.json()) as { pay_token: string };
  return data.pay_token;
}

// ─── Public API ──────────────────────────────────────────────────────

export async function initiatePayment(
  orderId: string,
  method: PaymentMethod,
  phone: string,
  amount: number
): Promise<void> {
  if (!config.MTN_MOMO_SUBSCRIPTION_KEY && !config.ORANGE_MONEY_CLIENT_ID) {
    logger.warn('Payment providers not configured — skipping payment initiation');
    return;
  }

  try {
    let providerRef: string;

    if (method === 'MTN_MOMO') {
      const externalRef = uuidv4();
      await requestMtnPayment(phone, amount, orderId, externalRef);
      providerRef = externalRef;
    } else if (method === 'ORANGE_MONEY') {
      providerRef = await requestOrangePayment(phone, amount, orderId);
    } else {
      return; // CASH — no payment initiation needed
    }

    await prisma.payment.update({
      where: { orderId },
      data: { providerRef, providerStatus: 'PENDING' },
    });
  } catch (err) {
    logger.error('Payment initiation failed', { orderId, method, error: err });
    throw err;
  }
}

export async function verifyMtnPayment(orderId: string): Promise<'SUCCESS' | 'PENDING' | 'FAILED'> {
  const payment = await prisma.payment.findUnique({ where: { orderId } });
  if (!payment?.providerRef) return 'PENDING';

  const status = await checkMtnPaymentStatus(payment.providerRef);

  if (status === 'SUCCESSFUL') {
    await prisma.payment.update({
      where: { orderId },
      data: { status: 'SUCCESS', completedAt: new Date(), providerStatus: status },
    });
    await prisma.order.update({
      where: { id: orderId },
      data: { paymentStatus: 'SUCCESS' },
    });
    return 'SUCCESS';
  }

  if (status === 'FAILED') {
    await prisma.payment.update({
      where: { orderId },
      data: { status: 'FAILED', providerStatus: status },
    });
    return 'FAILED';
  }

  return 'PENDING';
}

export async function handleOrangeWebhook(payload: {
  order_id: string;
  status: string;
  txnid: string;
}): Promise<void> {
  const { order_id, status, txnid } = payload;

  if (status === 'SUCCESS') {
    await prisma.payment.update({
      where: { orderId: order_id },
      data: { status: 'SUCCESS', completedAt: new Date(), providerRef: txnid },
    });
    await prisma.order.update({
      where: { id: order_id },
      data: { paymentStatus: 'SUCCESS' },
    });
  }
}
