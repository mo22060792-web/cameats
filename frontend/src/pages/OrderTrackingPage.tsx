import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { io, Socket } from 'socket.io-client';
import { orderApi } from '../services/api';
import { useAuthStore } from '../store/auth.store';
import { formatXAF } from '../utils/i18n';

const ORDER_STEPS = [
  { key: 'PENDING',          icon: '🕐', fr: 'En attente',         en: 'Pending' },
  { key: 'CONFIRMED',        icon: '✅', fr: 'Confirmé',           en: 'Confirmed' },
  { key: 'PREPARING',        icon: '👨‍🍳', fr: 'En préparation',    en: 'Preparing' },
  { key: 'READY_FOR_PICKUP', icon: '📦', fr: 'Prêt pour livraison', en: 'Ready for pickup' },
  { key: 'PICKED_UP',        icon: '🚴', fr: 'En route',           en: 'On the way' },
  { key: 'DELIVERED',        icon: '🎉', fr: 'Livré',              en: 'Delivered' },
];

interface OrderData {
  id: string;
  status: string;
  paymentMethod: string;
  paymentStatus: string;
  subtotal: number;
  deliveryFee: number;
  total: number;
  specialInstr?: string;
  estimatedTime?: number;
  createdAt: string;
  restaurant: { id: string; name: string; phone: string; logoUrl?: string };
  driver?: { user: { name: string; phone: string } };
  address?: { quartier: string; landmark: string };
  items: Array<{
    quantity: number;
    unitPrice: number;
    menuItem: { name: string; nameFr?: string; imageUrl?: string };
  }>;
}

export default function OrderTrackingPage() {
  const { id } = useParams<{ id: string }>();
  const lang = useAuthStore((s) => s.user?.preferredLang ?? 'fr');
  const token = useAuthStore((s) => s.token);
  const [liveStatus, setLiveStatus] = useState<string | null>(null);
  const [driverLocation, setDriverLocation] = useState<{ latitude: number; longitude: number } | null>(null);

  const { data, refetch } = useQuery({
    queryKey: ['order', id],
    queryFn: () => orderApi.getOrder(id!),
    refetchInterval: 30000,
  });

  const order: OrderData | undefined = data?.data?.data;

  // Socket.io real-time updates
  useEffect(() => {
    if (!id || !token) return;

    const socket: Socket = io('http://localhost:4000', { auth: { token } });

    socket.on('connect', () => {
      socket.emit('track_order', id);
    });

    socket.on('order_status_update', ({ status }: { status: string }) => {
      setLiveStatus(status);
      void refetch();
    });

    socket.on('driver_location', (loc: { latitude: number; longitude: number }) => {
      setDriverLocation(loc);
    });

    socket.on('payment_confirmed', () => {
      void refetch();
    });

    return () => {
      socket.emit('leave_order', id);
      socket.disconnect();
    };
  }, [id, token, refetch]);

  const currentStatus = liveStatus || order?.status || 'PENDING';
  const currentStepIndex = ORDER_STEPS.findIndex((s) => s.key === currentStatus);
  const isCancelled = currentStatus === 'CANCELLED';

  if (!order) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-pulse text-center">
          <p className="text-4xl mb-2">🔄</p>
          <p className="text-gray-500 text-sm">
            {lang === 'fr' ? 'Chargement...' : 'Loading...'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-lg mx-auto px-4 py-6">
        {/* Header */}
        <div className="flex items-center gap-3 mb-5">
          <Link to="/orders" className="text-gray-500">←</Link>
          <div>
            <h1 className="text-lg font-bold text-gray-900">
              {lang === 'fr' ? 'Suivi de commande' : 'Order tracking'}
            </h1>
            <p className="text-xs text-gray-400">#{id?.slice(-8).toUpperCase()}</p>
          </div>
        </div>

        {/* Status tracker */}
        {!isCancelled ? (
          <div className="bg-white rounded-xl shadow-sm p-5 mb-4">
            <div className="space-y-4">
              {ORDER_STEPS.map((step, idx) => {
                const isDone = idx <= currentStepIndex;
                const isCurrent = idx === currentStepIndex;
                return (
                  <div key={step.key} className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center text-lg flex-shrink-0 transition-all ${
                      isDone
                        ? 'bg-brand-500 shadow-md'
                        : 'bg-gray-100'
                    }`}>
                      {step.icon}
                    </div>
                    <div className="flex-1">
                      <p className={`text-sm font-medium ${isDone ? 'text-gray-900' : 'text-gray-400'}`}>
                        {lang === 'fr' ? step.fr : step.en}
                      </p>
                      {isCurrent && (
                        <div className="flex items-center gap-1 mt-0.5">
                          <div className="w-1.5 h-1.5 rounded-full bg-brand-500 animate-pulse" />
                          <span className="text-xs text-brand-600">
                            {lang === 'fr' ? 'En cours...' : 'In progress...'}
                          </span>
                        </div>
                      )}
                    </div>
                    {isDone && idx < currentStepIndex && (
                      <span className="text-green-500 text-sm">✓</span>
                    )}
                  </div>
                );
              })}
            </div>

            {order.estimatedTime && currentStatus !== 'DELIVERED' && (
              <div className="mt-4 pt-4 border-t text-center">
                <p className="text-xs text-gray-500">
                  {lang === 'fr' ? 'Temps estimé' : 'Estimated time'}
                </p>
                <p className="text-2xl font-bold text-brand-600">{order.estimatedTime} min</p>
              </div>
            )}
          </div>
        ) : (
          <div className="bg-red-50 border border-red-200 rounded-xl p-4 mb-4 text-center">
            <p className="text-3xl mb-2">❌</p>
            <p className="font-semibold text-red-700">
              {lang === 'fr' ? 'Commande annulée' : 'Order cancelled'}
            </p>
          </div>
        )}

        {/* Driver info */}
        {order.driver && ['PICKED_UP'].includes(currentStatus) && (
          <div className="bg-white rounded-xl shadow-sm p-4 mb-4">
            <h3 className="font-semibold text-gray-800 mb-2 text-sm">
              🚴 {lang === 'fr' ? 'Votre livreur' : 'Your driver'}
            </h3>
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium text-gray-900">{order.driver.user.name}</p>
                <p className="text-sm text-gray-500">{order.driver.user.phone}</p>
              </div>
              <a
                href={`tel:${order.driver.user.phone}`}
                className="bg-green-500 text-white px-4 py-2 rounded-lg text-sm font-medium"
              >
                📞 {lang === 'fr' ? 'Appeler' : 'Call'}
              </a>
            </div>
          </div>
        )}

        {/* Restaurant info */}
        <div className="bg-white rounded-xl shadow-sm p-4 mb-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-semibold text-gray-900">{order.restaurant.name}</p>
              <p className="text-sm text-gray-500">📞 {order.restaurant.phone}</p>
            </div>
            <a
              href={`tel:${order.restaurant.phone}`}
              className="border border-gray-200 px-3 py-1.5 rounded-lg text-sm text-gray-600"
            >
              {lang === 'fr' ? 'Appeler' : 'Call'}
            </a>
          </div>
        </div>

        {/* Order summary */}
        <div className="bg-white rounded-xl shadow-sm p-4 mb-4">
          <h3 className="font-semibold text-gray-800 mb-3 text-sm">
            🧾 {lang === 'fr' ? 'Détail de la commande' : 'Order details'}
          </h3>
          <div className="space-y-2">
            {order.items.map((item, i) => (
              <div key={i} className="flex justify-between text-sm">
                <span className="text-gray-600">
                  {item.quantity}x {lang === 'fr' && item.menuItem.nameFr ? item.menuItem.nameFr : item.menuItem.name}
                </span>
                <span className="text-gray-800 font-medium">{formatXAF(item.unitPrice * item.quantity)}</span>
              </div>
            ))}
            <div className="border-t pt-2 mt-2 space-y-1">
              <div className="flex justify-between text-sm text-gray-500">
                <span>{lang === 'fr' ? 'Sous-total' : 'Subtotal'}</span>
                <span>{formatXAF(order.subtotal)}</span>
              </div>
              <div className="flex justify-between text-sm text-gray-500">
                <span>{lang === 'fr' ? 'Livraison' : 'Delivery'}</span>
                <span>{formatXAF(order.deliveryFee)}</span>
              </div>
              <div className="flex justify-between font-bold text-gray-900">
                <span>Total</span>
                <span className="text-brand-600">{formatXAF(order.total)}</span>
              </div>
            </div>
          </div>

          {/* Payment status */}
          <div className="mt-3 pt-3 border-t flex items-center justify-between">
            <span className="text-sm text-gray-500">
              {lang === 'fr' ? 'Paiement' : 'Payment'}
            </span>
            <span className={`text-xs font-semibold px-2 py-1 rounded-full ${
              order.paymentStatus === 'SUCCESS'
                ? 'bg-green-100 text-green-700'
                : order.paymentStatus === 'FAILED'
                ? 'bg-red-100 text-red-700'
                : 'bg-yellow-100 text-yellow-700'
            }`}>
              {order.paymentMethod === 'CASH'
                ? (lang === 'fr' ? 'Espèces' : 'Cash')
                : order.paymentMethod.replace('_', ' ')}
              {' — '}
              {order.paymentStatus === 'SUCCESS'
                ? (lang === 'fr' ? 'Payé' : 'Paid')
                : order.paymentStatus === 'FAILED'
                ? (lang === 'fr' ? 'Échoué' : 'Failed')
                : (lang === 'fr' ? 'En attente' : 'Pending')}
            </span>
          </div>
        </div>

        {/* Review button */}
        {currentStatus === 'DELIVERED' && (
          <Link
            to={`/orders/${id}/review`}
            className="w-full bg-amber-500 hover:bg-amber-600 text-white py-3 rounded-xl font-semibold text-center block"
          >
            ⭐ {lang === 'fr' ? 'Laisser un avis' : 'Leave a review'}
          </Link>
        )}
      </div>
    </div>
  );
}
