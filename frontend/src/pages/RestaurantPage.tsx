import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { restaurantApi } from '../services/api';
import { useCartStore } from '../store/cart.store';
import { useAuthStore } from '../store/auth.store';
import { formatXAF } from '../utils/i18n';

interface MenuItem {
  id: string;
  name: string;
  nameFr?: string;
  description?: string;
  descriptionFr?: string;
  price: number;
  imageUrl?: string;
  isAvailable: boolean;
  isPopular: boolean;
  prepTime: number;
}

interface Category {
  id: string;
  name: string;
  nameFr?: string;
  menuItems: MenuItem[];
}

interface Restaurant {
  id: string;
  name: string;
  nameFr?: string;
  description?: string;
  bannerUrl?: string;
  logoUrl?: string;
  quartier: string;
  landmark: string;
  isOpen: boolean;
  deliveryFee: number;
  minOrder: number;
  avgDeliveryTime: number;
  rating: number;
  whatsapp?: string;
  categories: Category[];
}

export default function RestaurantPage() {
  const { id } = useParams<{ id: string }>();
  const lang = useAuthStore((s) => s.user?.preferredLang ?? 'fr');
  const { addItem, items: cartItems, restaurantId: cartRestaurantId } = useCartStore();
  const [activeCategory, setActiveCategory] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['restaurant', id],
    queryFn: () => restaurantApi.get(id!),
  });

  const restaurant: Restaurant | undefined = data?.data?.data;

  if (isLoading) return <LoadingSkeleton />;
  if (!restaurant) return <div className="p-8 text-center">Restaurant introuvable</div>;

  const categories = restaurant.categories.filter((c) => c.menuItems.length > 0);
  const cartCount = cartItems.reduce((n, i) => n + i.quantity, 0);
  const cartTotal = cartItems.reduce((s, i) => s + i.price * i.quantity, 0);

  function handleAddItem(item: MenuItem) {
    if (!restaurant) return;

    if (cartRestaurantId && cartRestaurantId !== restaurant.id && cartItems.length > 0) {
      const confirm = window.confirm(
        lang === 'fr'
          ? 'Votre panier contient des plats d\'un autre restaurant. Vider le panier ?'
          : 'Your cart has items from another restaurant. Clear cart?'
      );
      if (!confirm) return;
    }

    addItem(
      {
        menuItemId: item.id,
        name: item.name,
        nameFr: item.nameFr,
        price: item.price,
        quantity: 1,
        imageUrl: item.imageUrl,
      },
      restaurant.id,
      restaurant.name,
      restaurant.deliveryFee
    );

    toast.success(lang === 'fr' ? 'Ajouté au panier !' : 'Added to cart!', {
      duration: 1500,
      position: 'bottom-center',
    });
  }

  const name = lang === 'fr' && restaurant.nameFr ? restaurant.nameFr : restaurant.name;

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Back button */}
      <div className="max-w-5xl mx-auto px-4 pt-4">
        <Link to="/" className="flex items-center gap-1 text-gray-500 hover:text-gray-800 text-sm">
          ← {lang === 'fr' ? 'Retour' : 'Back'}
        </Link>
      </div>

      {/* Banner */}
      <div className="max-w-5xl mx-auto px-4 mt-3">
        <div className="relative h-48 rounded-2xl overflow-hidden bg-gradient-to-r from-orange-200 to-amber-200">
          {restaurant.bannerUrl && (
            <img src={restaurant.bannerUrl} alt={name} className="w-full h-full object-cover" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
          <div className="absolute bottom-4 left-4 text-white">
            <h1 className="text-2xl font-bold">{name}</h1>
            <p className="text-sm text-white/80">📍 {restaurant.quartier} — {restaurant.landmark}</p>
          </div>
          <div className={`absolute top-3 right-3 px-3 py-1 rounded-full text-xs font-semibold ${
            restaurant.isOpen ? 'bg-green-500 text-white' : 'bg-gray-600 text-white'
          }`}>
            {restaurant.isOpen
              ? (lang === 'fr' ? 'Ouvert' : 'Open')
              : (lang === 'fr' ? 'Fermé' : 'Closed')}
          </div>
        </div>
      </div>

      {/* Info bar */}
      <div className="max-w-5xl mx-auto px-4 mt-3">
        <div className="bg-white rounded-xl p-3 flex items-center gap-4 text-sm text-gray-600 shadow-sm">
          <span>⭐ {restaurant.rating > 0 ? restaurant.rating.toFixed(1) : 'Nouveau'}</span>
          <span>⏱ {restaurant.avgDeliveryTime} min</span>
          <span>🚴 {formatXAF(restaurant.deliveryFee)}</span>
          <span>Min: {formatXAF(restaurant.minOrder)}</span>
          {restaurant.whatsapp && (
            <a
              href={`https://wa.me/${restaurant.whatsapp}`}
              target="_blank"
              rel="noreferrer"
              className="ml-auto text-green-600 font-medium"
            >
              💬 WhatsApp
            </a>
          )}
        </div>
      </div>

      {/* Category tabs */}
      <div className="max-w-5xl mx-auto px-4 mt-4">
        <div className="flex gap-2 overflow-x-auto pb-2">
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => {
                setActiveCategory(cat.id);
                document.getElementById(`cat-${cat.id}`)?.scrollIntoView({ behavior: 'smooth' });
              }}
              className={`px-3 py-1.5 rounded-full text-sm whitespace-nowrap transition-colors ${
                activeCategory === cat.id
                  ? 'bg-brand-500 text-white'
                  : 'bg-white text-gray-600 border border-gray-200'
              }`}
            >
              {lang === 'fr' && cat.nameFr ? cat.nameFr : cat.name}
            </button>
          ))}
        </div>
      </div>

      {/* Menu */}
      <div className="max-w-5xl mx-auto px-4 mt-4 pb-32">
        {categories.map((cat) => (
          <div key={cat.id} id={`cat-${cat.id}`} className="mb-6">
            <h2 className="font-semibold text-gray-800 mb-3">
              {lang === 'fr' && cat.nameFr ? cat.nameFr : cat.name}
            </h2>
            <div className="space-y-3">
              {cat.menuItems.map((item) => (
                <MenuItemCard
                  key={item.id}
                  item={item}
                  lang={lang}
                  isOpen={restaurant.isOpen}
                  onAdd={() => handleAddItem(item)}
                  cartQty={cartItems.find((c) => c.menuItemId === item.id)?.quantity ?? 0}
                />
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Sticky cart bar */}
      {cartCount > 0 && cartRestaurantId === restaurant.id && (
        <div className="fixed bottom-0 left-0 right-0 p-4 bg-white border-t shadow-lg">
          <div className="max-w-5xl mx-auto">
            <Link
              to="/cart"
              className="w-full bg-brand-500 hover:bg-brand-600 text-white flex items-center justify-between px-5 py-3 rounded-xl font-semibold"
            >
              <span className="bg-brand-700 rounded px-2 py-0.5 text-sm">{cartCount}</span>
              <span>{lang === 'fr' ? 'Voir le panier' : 'View cart'}</span>
              <span>{formatXAF(cartTotal)}</span>
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

function MenuItemCard({
  item, lang, isOpen, onAdd, cartQty,
}: {
  item: MenuItem;
  lang: string;
  isOpen: boolean;
  onAdd: () => void;
  cartQty: number;
}) {
  const name = lang === 'fr' && item.nameFr ? item.nameFr : item.name;
  const desc = lang === 'fr' && item.descriptionFr ? item.descriptionFr : item.description;

  return (
    <div className={`bg-white rounded-xl p-3 flex gap-3 shadow-sm ${!item.isAvailable ? 'opacity-50' : ''}`}>
      {item.imageUrl ? (
        <img src={item.imageUrl} alt={name} className="w-20 h-20 rounded-lg object-cover flex-shrink-0" />
      ) : (
        <div className="w-20 h-20 rounded-lg bg-orange-50 flex items-center justify-center text-3xl flex-shrink-0">
          🍛
        </div>
      )}

      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="font-medium text-gray-900 text-sm">{name}</h3>
            {item.isPopular && (
              <span className="text-xs text-brand-600 font-medium">⭐ Populaire</span>
            )}
            {desc && <p className="text-xs text-gray-500 mt-0.5 line-clamp-2">{desc}</p>}
          </div>
        </div>

        <div className="flex items-center justify-between mt-2">
          <span className="font-bold text-gray-900">{formatXAF(item.price)}</span>

          {item.isAvailable && isOpen ? (
            <button
              onClick={onAdd}
              className="bg-brand-500 hover:bg-brand-600 text-white rounded-full w-8 h-8 flex items-center justify-center text-lg transition-colors relative"
            >
              +
              {cartQty > 0 && (
                <span className="absolute -top-1 -right-1 bg-brand-700 text-white text-xs rounded-full w-4 h-4 flex items-center justify-center">
                  {cartQty}
                </span>
              )}
            </button>
          ) : (
            <span className="text-xs text-gray-400">
              {!isOpen
                ? (lang === 'fr' ? 'Fermé' : 'Closed')
                : (lang === 'fr' ? 'Indisponible' : 'Unavailable')}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

function LoadingSkeleton() {
  return (
    <div className="max-w-5xl mx-auto px-4 py-4 animate-pulse">
      <div className="h-48 bg-gray-200 rounded-2xl mb-4" />
      <div className="h-16 bg-gray-200 rounded-xl mb-4" />
      <div className="space-y-3">
        {[...Array(5)].map((_, i) => (
          <div key={i} className="h-24 bg-gray-200 rounded-xl" />
        ))}
      </div>
    </div>
  );
}
