import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { useCartStore } from '../store/cart.store';
import { useAuthStore } from '../store/auth.store';
import { orderApi, addressApi } from '../services/api';
import { formatXAF } from '../utils/i18n';

type PaymentMethod = 'MTN_MOMO' | 'ORANGE_MONEY' | 'CASH';

interface Address {
  id: string;
  label: string;
  quartier: string;
  landmark: string;
  city: string;
  isDefault: boolean;
}

export default function CartPage() {
  const lang = useAuthStore((s) => s.user?.preferredLang ?? 'fr');
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const user = useAuthStore((s) => s.user);
  const navigate = useNavigate();

  const { items, restaurantId, restaurantName, deliveryFee, updateQuantity, removeItem, clearCart } = useCartStore();
  const subtotal = useCartStore((s) => s.subtotal());

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('MTN_MOMO');
  const [momoPhone, setMomoPhone] = useState(user?.phone ?? '');
  const [selectedAddressId, setSelectedAddressId] = useState<string>('');
  const [promoCode, setPromoCode] = useState('');
  const [specialInstr, setSpecialInstr] = useState('');

  const { data: addressData } = useQuery({
    queryKey: ['addresses'],
    queryFn: () => addressApi.list(),
    enabled: isAuthenticated,
  });
  const addresses: Address[] = addressData?.data?.data ?? [];

  const { mutate: placeOrder, isPending } = useMutation({
    mutationFn: () =>
      orderApi.create({
        restaurantId: restaurantId!,
        items: items.map((i) => ({
          menuItemId: i.menuItemId,
          quantity: i.quantity,
          notes: i.notes,
        })),
        paymentMethod,
        addressId: selectedAddressId || undefined,
        specialInstr: specialInstr || undefined,
        promoCode: promoCode || undefined,
        momoPhone: ['MTN_MOMO', 'ORANGE_MONEY'].includes(paymentMethod) ? momoPhone : undefined,
      }),
    onSuccess: ({ data }) => {
      clearCart();
      toast.success(lang === 'fr' ? 'Commande passée !' : 'Order placed!');
      navigate(`/orders/${data.data.id}`);
    },
    onError: (err: { response?: { data?: { error?: string } } }) => {
      toast.error(err.response?.data?.error || (lang === 'fr' ? 'Erreur lors de la commande' : 'Order failed'));
    },
  });

  if (items.length === 0) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center p-8 text-center">
        <p className="text-5xl mb-4">🛒</p>
        <h2 className="text-xl font-semibold text-gray-700 mb-2">
          {lang === 'fr' ? 'Votre panier est vide' : 'Your cart is empty'}
        </h2>
        <Link to="/" className="mt-4 bg-brand-500 text-white px-6 py-2.5 rounded-xl font-medium">
          {lang === 'fr' ? 'Commander maintenant' : 'Order now'}
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-lg mx-auto px-4 py-6">
        <div className="flex items-center gap-3 mb-5">
          <Link to={`/restaurants/${restaurantId}`} className="text-gray-500">←</Link>
          <h1 className="text-xl font-bold text-gray-900">
            {lang === 'fr' ? 'Mon panier' : 'My cart'}
          </h1>
        </div>

        {/* Restaurant info */}
        <p className="text-sm text-gray-500 mb-4">
          🍽️ {restaurantName}
        </p>

        {/* Cart items */}
        <div className="bg-white rounded-xl shadow-sm mb-4 overflow-hidden">
          {items.map((item) => (
            <div key={item.menuItemId} className="flex items-center gap-3 p-3 border-b last:border-0">
              <div className="w-12 h-12 rounded-lg bg-orange-50 flex items-center justify-center text-xl flex-shrink-0">
                {item.imageUrl ? (
                  <img src={item.imageUrl} alt={item.name} className="w-full h-full object-cover rounded-lg" />
                ) : '🍛'}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium text-sm text-gray-900 truncate">
                  {lang === 'fr' && item.nameFr ? item.nameFr : item.name}
                </p>
                <p className="text-xs text-gray-500">{formatXAF(item.price)}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => updateQuantity(item.menuItemId, item.quantity - 1)}
                  className="w-7 h-7 rounded-full border border-gray-300 flex items-center justify-center text-gray-600 hover:border-brand-500"
                >
                  -
                </button>
                <span className="text-sm font-semibold w-4 text-center">{item.quantity}</span>
                <button
                  onClick={() => updateQuantity(item.menuItemId, item.quantity + 1)}
                  className="w-7 h-7 rounded-full bg-brand-500 text-white flex items-center justify-center"
                >
                  +
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Delivery address */}
        {isAuthenticated && addresses.length > 0 && (
          <div className="bg-white rounded-xl shadow-sm p-4 mb-4">
            <h3 className="font-semibold text-gray-800 mb-2 text-sm">
              📍 {lang === 'fr' ? 'Adresse de livraison' : 'Delivery address'}
            </h3>
            <select
              value={selectedAddressId}
              onChange={(e) => setSelectedAddressId(e.target.value)}
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400"
            >
              <option value="">
                {lang === 'fr' ? 'Choisir une adresse' : 'Choose an address'}
              </option>
              {addresses.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.label} — {a.quartier}, {a.landmark}
                </option>
              ))}
            </select>
            <Link to="/addresses/new" className="text-xs text-brand-600 mt-1 inline-block">
              + {lang === 'fr' ? 'Ajouter une adresse' : 'Add address'}
            </Link>
          </div>
        )}

        {/* Special instructions */}
        <div className="bg-white rounded-xl shadow-sm p-4 mb-4">
          <h3 className="font-semibold text-gray-800 mb-2 text-sm">
            📝 {lang === 'fr' ? 'Instructions spéciales' : 'Special instructions'}
          </h3>
          <textarea
            value={specialInstr}
            onChange={(e) => setSpecialInstr(e.target.value)}
            placeholder={lang === 'fr' ? 'Ex: Sans piment, allergies...' : 'E.g. No spice, allergies...'}
            rows={2}
            className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400 resize-none"
          />
        </div>

        {/* Promo code */}
        <div className="bg-white rounded-xl shadow-sm p-4 mb-4">
          <h3 className="font-semibold text-gray-800 mb-2 text-sm">
            🏷️ {lang === 'fr' ? 'Code promo' : 'Promo code'}
          </h3>
          <input
            type="text"
            value={promoCode}
            onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
            placeholder="CAMEATS10"
            className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400"
          />
        </div>

        {/* Payment method */}
        <div className="bg-white rounded-xl shadow-sm p-4 mb-4">
          <h3 className="font-semibold text-gray-800 mb-3 text-sm">
            💳 {lang === 'fr' ? 'Mode de paiement' : 'Payment method'}
          </h3>
          <div className="space-y-2">
            {[
              { id: 'MTN_MOMO', icon: '🟡', label: 'MTN Mobile Money' },
              { id: 'ORANGE_MONEY', icon: '🟠', label: 'Orange Money' },
              { id: 'CASH', icon: '💵', label: lang === 'fr' ? 'Espèces à la livraison' : 'Cash on delivery' },
            ].map((m) => (
              <label key={m.id} className="flex items-center gap-3 cursor-pointer">
                <input
                  type="radio"
                  name="payment"
                  value={m.id}
                  checked={paymentMethod === m.id}
                  onChange={() => setPaymentMethod(m.id as PaymentMethod)}
                  className="accent-brand-500"
                />
                <span className="text-xl">{m.icon}</span>
                <span className="text-sm font-medium text-gray-700">{m.label}</span>
              </label>
            ))}
          </div>

          {(paymentMethod === 'MTN_MOMO' || paymentMethod === 'ORANGE_MONEY') && (
            <div className="mt-3">
              <label className="block text-xs text-gray-600 mb-1">
                {lang === 'fr' ? 'Numéro MoMo' : 'MoMo phone number'}
              </label>
              <input
                type="tel"
                value={momoPhone}
                onChange={(e) => setMomoPhone(e.target.value)}
                placeholder="+237 6XX XX XX XX"
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400"
              />
            </div>
          )}
        </div>

        {/* Summary */}
        <div className="bg-white rounded-xl shadow-sm p-4 mb-6">
          <h3 className="font-semibold text-gray-800 mb-3 text-sm">
            🧾 {lang === 'fr' ? 'Récapitulatif' : 'Summary'}
          </h3>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between text-gray-600">
              <span>{lang === 'fr' ? 'Sous-total' : 'Subtotal'}</span>
              <span>{formatXAF(subtotal)}</span>
            </div>
            <div className="flex justify-between text-gray-600">
              <span>{lang === 'fr' ? 'Livraison' : 'Delivery'}</span>
              <span>{formatXAF(deliveryFee)}</span>
            </div>
            <div className="flex justify-between font-bold text-gray-900 pt-2 border-t">
              <span>Total</span>
              <span className="text-brand-600">{formatXAF(subtotal + deliveryFee)}</span>
            </div>
          </div>
        </div>

        {/* Place order */}
        {!isAuthenticated ? (
          <Link
            to="/login"
            className="w-full bg-brand-500 text-white py-3 rounded-xl font-semibold text-center block"
          >
            {lang === 'fr' ? 'Se connecter pour commander' : 'Login to order'}
          </Link>
        ) : (
          <button
            onClick={() => placeOrder()}
            disabled={isPending}
            className="w-full bg-brand-500 hover:bg-brand-600 disabled:bg-gray-300 text-white py-3 rounded-xl font-semibold transition-colors"
          >
            {isPending
              ? (lang === 'fr' ? 'Commande en cours...' : 'Placing order...')
              : `${lang === 'fr' ? 'Commander' : 'Place order'} — ${formatXAF(subtotal + deliveryFee)}`}
          </button>
        )}
      </div>
    </div>
  );
}
