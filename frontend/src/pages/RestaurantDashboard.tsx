import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { io, Socket } from 'socket.io-client';
import toast from 'react-hot-toast';
import { restaurantApi, orderApi } from '../services/api';
import { useAuthStore } from '../store/auth.store';
import { formatXAF } from '../utils/i18n';

const STATUS_LABELS: Record<string, { fr: string; en: string; next?: string; color: string }> = {
  PENDING:          { fr: 'En attente',      en: 'Pending',         next: 'CONFIRMED',        color: 'bg-yellow-100 text-yellow-700' },
  CONFIRMED:        { fr: 'Confirmé',        en: 'Confirmed',       next: 'PREPARING',        color: 'bg-blue-100 text-blue-700' },
  PREPARING:        { fr: 'En préparation',  en: 'Preparing',       next: 'READY_FOR_PICKUP', color: 'bg-purple-100 text-purple-700' },
  READY_FOR_PICKUP: { fr: 'Prêt',            en: 'Ready',           next: undefined,          color: 'bg-green-100 text-green-700' },
  PICKED_UP:        { fr: 'En route',        en: 'On the way',      next: undefined,          color: 'bg-indigo-100 text-indigo-700' },
  DELIVERED:        { fr: 'Livré',           en: 'Delivered',       next: undefined,          color: 'bg-gray-100 text-gray-600' },
  CANCELLED:        { fr: 'Annulé',          en: 'Cancelled',       next: undefined,          color: 'bg-red-100 text-red-700' },
};

interface Order {
  id: string;
  status: string;
  total: number;
  createdAt: string;
  paymentMethod: string;
  customer: { name: string; phone: string };
  address?: { quartier: string; landmark: string };
  items: Array<{
    quantity: number;
    menuItem: { name: string; nameFr?: string };
  }>;
}

export default function RestaurantDashboard() {
  const lang = useAuthStore((s) => s.user?.preferredLang ?? 'fr');
  const token = useAuthStore((s) => s.token);
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'orders' | 'menu'>('orders');
  const [restaurantId, setRestaurantId] = useState<string | null>(null);

  const { data: meData } = useQuery({
    queryKey: ['me'],
    queryFn: async () => {
      const { authApi } = await import('../services/api');
      return authApi.getMe();
    },
  });

  useEffect(() => {
    const rest = meData?.data?.data?.restaurant;
    if (rest?.id) setRestaurantId(rest.id);
  }, [meData]);

  const { data: ordersData, refetch: refetchOrders } = useQuery({
    queryKey: ['restaurant-orders'],
    queryFn: () => restaurantApi.getMyOrders({ status: undefined }),
    refetchInterval: 60000,
  });

  const { mutate: updateStatus } = useMutation({
    mutationFn: ({ orderId, status }: { orderId: string; status: string }) =>
      orderApi.updateStatus(orderId, status),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['restaurant-orders'] });
      toast.success(lang === 'fr' ? 'Statut mis à jour' : 'Status updated');
    },
  });

  const { mutate: toggleOpen } = useMutation({
    mutationFn: restaurantApi.toggleOpen,
    onSuccess: ({ data }) => {
      toast.success(
        data.data.isOpen
          ? (lang === 'fr' ? 'Restaurant ouvert !' : 'Restaurant opened!')
          : (lang === 'fr' ? 'Restaurant fermé.' : 'Restaurant closed.')
      );
      void queryClient.invalidateQueries({ queryKey: ['me'] });
    },
  });

  // Real-time new orders
  useEffect(() => {
    if (!restaurantId || !token) return;

    const socket: Socket = io('http://localhost:4000', { auth: { token } });
    socket.on('connect', () => socket.emit('join_restaurant', restaurantId));
    socket.on('new_order', () => {
      void refetchOrders();
      toast('🔔 ' + (lang === 'fr' ? 'Nouvelle commande !' : 'New order!'), {
        duration: 5000,
        position: 'top-right',
      });
    });

    return () => socket.disconnect();
  }, [restaurantId, token, refetchOrders, lang]);

  const orders: Order[] = ordersData?.data?.data ?? [];
  const isOpen = meData?.data?.data?.restaurant?.isOpen;

  const pendingOrders = orders.filter((o) => ['PENDING', 'CONFIRMED', 'PREPARING'].includes(o.status));
  const activeOrders = orders.filter((o) => ['READY_FOR_PICKUP', 'PICKED_UP'].includes(o.status));
  const doneOrders = orders.filter((o) => ['DELIVERED', 'CANCELLED'].includes(o.status));

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between">
          <div>
            <h1 className="font-bold text-gray-900">🍽️ CamEats</h1>
            <p className="text-xs text-gray-500">
              {lang === 'fr' ? 'Dashboard Restaurant' : 'Restaurant Dashboard'}
            </p>
          </div>
          <button
            onClick={() => toggleOpen()}
            className={`px-4 py-2 rounded-full text-sm font-semibold transition-colors ${
              isOpen
                ? 'bg-green-500 text-white'
                : 'bg-gray-200 text-gray-700'
            }`}
          >
            {isOpen
              ? (lang === 'fr' ? '🟢 Ouvert' : '🟢 Open')
              : (lang === 'fr' ? '🔴 Fermé' : '🔴 Closed')}
          </button>
        </div>
      </header>

      {/* Stats */}
      <div className="max-w-4xl mx-auto px-4 py-4">
        <div className="grid grid-cols-3 gap-3 mb-4">
          <StatCard
            icon="🕐"
            count={pendingOrders.length}
            label={lang === 'fr' ? 'En attente' : 'Pending'}
            color="bg-yellow-50 border-yellow-200"
          />
          <StatCard
            icon="🚴"
            count={activeOrders.length}
            label={lang === 'fr' ? 'En route' : 'Active'}
            color="bg-blue-50 border-blue-200"
          />
          <StatCard
            icon="✅"
            count={doneOrders.filter((o) => o.status === 'DELIVERED').length}
            label={lang === 'fr' ? 'Livrées' : 'Delivered'}
            color="bg-green-50 border-green-200"
          />
        </div>

        {/* Orders list */}
        <div>
          {/* Pending */}
          {pendingOrders.length > 0 && (
            <div className="mb-4">
              <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-2">
                {lang === 'fr' ? 'À traiter' : 'To process'} ({pendingOrders.length})
              </h2>
              <div className="space-y-3">
                {pendingOrders.map((order) => (
                  <OrderCard
                    key={order.id}
                    order={order}
                    lang={lang}
                    onUpdateStatus={(status) => updateStatus({ orderId: order.id, status })}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Active */}
          {activeOrders.length > 0 && (
            <div className="mb-4">
              <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-2">
                {lang === 'fr' ? 'En livraison' : 'In delivery'} ({activeOrders.length})
              </h2>
              <div className="space-y-3">
                {activeOrders.map((order) => (
                  <OrderCard
                    key={order.id}
                    order={order}
                    lang={lang}
                    onUpdateStatus={(status) => updateStatus({ orderId: order.id, status })}
                  />
                ))}
              </div>
            </div>
          )}

          {orders.length === 0 && (
            <div className="text-center py-16 text-gray-400">
              <p className="text-4xl mb-2">📭</p>
              <p>{lang === 'fr' ? 'Aucune commande pour l\'instant' : 'No orders yet'}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function StatCard({ icon, count, label, color }: {
  icon: string; count: number; label: string; color: string;
}) {
  return (
    <div className={`border rounded-xl p-3 text-center ${color}`}>
      <p className="text-2xl">{icon}</p>
      <p className="text-2xl font-bold text-gray-900">{count}</p>
      <p className="text-xs text-gray-500">{label}</p>
    </div>
  );
}

function OrderCard({ order, lang, onUpdateStatus }: {
  order: Order;
  lang: string;
  onUpdateStatus: (status: string) => void;
}) {
  const statusInfo = STATUS_LABELS[order.status];
  const label = lang === 'fr' ? statusInfo.fr : statusInfo.en;

  return (
    <div className="bg-white rounded-xl shadow-sm p-4">
      <div className="flex items-start justify-between mb-2">
        <div>
          <span className="font-mono text-xs text-gray-400">#{order.id.slice(-8).toUpperCase()}</span>
          <p className="font-semibold text-gray-900">{order.customer.name}</p>
          <p className="text-xs text-gray-500">📞 {order.customer.phone}</p>
        </div>
        <div className="text-right">
          <span className={`text-xs font-semibold px-2 py-1 rounded-full ${statusInfo.color}`}>
            {label}
          </span>
          <p className="font-bold text-brand-600 mt-1">{formatXAF(order.total)}</p>
        </div>
      </div>

      {/* Items */}
      <div className="text-sm text-gray-600 mb-2">
        {order.items.map((item, i) => (
          <span key={i}>
            {item.quantity}× {lang === 'fr' && item.menuItem.nameFr ? item.menuItem.nameFr : item.menuItem.name}
            {i < order.items.length - 1 ? ', ' : ''}
          </span>
        ))}
      </div>

      {/* Delivery address */}
      {order.address && (
        <p className="text-xs text-gray-400 mb-3">
          📍 {order.address.quartier} — {order.address.landmark}
        </p>
      )}

      {/* Payment method */}
      <p className="text-xs text-gray-400 mb-3">
        💳 {order.paymentMethod === 'MTN_MOMO' ? 'MTN MoMo' : order.paymentMethod === 'ORANGE_MONEY' ? 'Orange Money' : (lang === 'fr' ? 'Espèces' : 'Cash')}
      </p>

      {/* Action buttons */}
      <div className="flex gap-2">
        {statusInfo.next && (
          <button
            onClick={() => onUpdateStatus(statusInfo.next!)}
            className="flex-1 bg-brand-500 hover:bg-brand-600 text-white py-2 rounded-lg text-sm font-medium transition-colors"
          >
            {statusInfo.next === 'CONFIRMED'
              ? (lang === 'fr' ? '✓ Accepter' : '✓ Accept')
              : statusInfo.next === 'PREPARING'
              ? (lang === 'fr' ? '👨‍🍳 Préparer' : '👨‍🍳 Prepare')
              : (lang === 'fr' ? '📦 Marquer prêt' : '📦 Mark ready')}
          </button>
        )}
        {order.status === 'PENDING' && (
          <button
            onClick={() => onUpdateStatus('CANCELLED')}
            className="px-3 py-2 border border-red-200 text-red-600 rounded-lg text-sm hover:bg-red-50"
          >
            {lang === 'fr' ? 'Refuser' : 'Decline'}
          </button>
        )}
      </div>
    </div>
  );
}
