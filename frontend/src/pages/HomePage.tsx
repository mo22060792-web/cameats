import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { restaurantApi } from '../services/api';
import { useAuthStore } from '../store/auth.store';
import { formatXAF, t_field } from '../utils/i18n';
import { useCartStore } from '../store/cart.store';

const CITIES = ['Douala', 'Yaoundé'];

interface Restaurant {
  id: string;
  name: string;
  nameFr?: string;
  logoUrl?: string;
  bannerUrl?: string;
  quartier: string;
  landmark: string;
  city: string;
  isOpen: boolean;
  deliveryFee: number;
  minOrder: number;
  avgDeliveryTime: number;
  rating: number;
  totalOrders: number;
}

export default function HomePage() {
  const user = useAuthStore((s) => s.user);
  const lang = user?.preferredLang ?? 'fr';
  const [city, setCity] = useState('Douala');
  const [search, setSearch] = useState('');
  const cartCount = useCartStore((s) => s.items.reduce((n, i) => n + i.quantity, 0));

  const { data, isLoading } = useQuery({
    queryKey: ['restaurants', city, search],
    queryFn: () => restaurantApi.list({ city, search: search || undefined }),
  });

  const restaurants: Restaurant[] = data?.data?.data ?? [];

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2">
            <span className="text-2xl">🍽️</span>
            <span className="text-xl font-bold text-brand-600">CamEats</span>
          </Link>

          <div className="flex items-center gap-3">
            <Link to="/cart" className="relative p-2">
              <span className="text-xl">🛒</span>
              {cartCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-brand-500 text-white text-xs rounded-full w-4 h-4 flex items-center justify-center">
                  {cartCount}
                </span>
              )}
            </Link>
            {user ? (
              <Link to="/profile" className="flex items-center gap-2">
                <div className="w-8 h-8 bg-brand-100 rounded-full flex items-center justify-center">
                  <span className="text-brand-700 font-semibold text-sm">
                    {user.name[0].toUpperCase()}
                  </span>
                </div>
              </Link>
            ) : (
              <Link
                to="/login"
                className="bg-brand-500 text-white px-4 py-1.5 rounded-full text-sm font-medium"
              >
                {lang === 'fr' ? 'Connexion' : 'Login'}
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-6">
        {/* Hero */}
        <div className="bg-gradient-to-r from-brand-500 to-brand-700 rounded-2xl p-6 mb-6 text-white">
          <h1 className="text-2xl font-bold mb-1">
            {lang === 'fr'
              ? `Bonjour${user ? `, ${user.name.split(' ')[0]}` : ''} ! 🌟`
              : `Hello${user ? `, ${user.name.split(' ')[0]}` : ''}! 🌟`}
          </h1>
          <p className="text-brand-100 text-sm">
            {lang === 'fr'
              ? 'Que voulez-vous manger aujourd\'hui ?'
              : 'What would you like to eat today?'}
          </p>
        </div>

        {/* City selector */}
        <div className="flex gap-2 mb-4 overflow-x-auto pb-1">
          {CITIES.map((c) => (
            <button
              key={c}
              onClick={() => setCity(c)}
              className={`px-4 py-1.5 rounded-full text-sm font-medium whitespace-nowrap transition-colors ${
                city === c
                  ? 'bg-brand-500 text-white'
                  : 'bg-white text-gray-600 border border-gray-200 hover:border-brand-300'
              }`}
            >
              📍 {c}
            </button>
          ))}
        </div>

        {/* Search */}
        <div className="relative mb-6">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">🔍</span>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={lang === 'fr' ? 'Rechercher un restaurant...' : 'Search restaurants...'}
            className="w-full bg-white border border-gray-200 rounded-xl pl-10 pr-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400"
          />
        </div>

        {/* Restaurant list */}
        <h2 className="text-lg font-semibold text-gray-800 mb-3">
          {lang === 'fr' ? 'Restaurants disponibles' : 'Available restaurants'}
          <span className="text-sm text-gray-400 font-normal ml-2">({restaurants.length})</span>
        </h2>

        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="bg-white rounded-xl h-48 animate-pulse" />
            ))}
          </div>
        ) : restaurants.length === 0 ? (
          <div className="text-center py-16 text-gray-400">
            <p className="text-4xl mb-3">🍽️</p>
            <p className="font-medium">
              {lang === 'fr'
                ? 'Aucun restaurant trouvé'
                : 'No restaurants found'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {restaurants.map((r) => (
              <RestaurantCard key={r.id} restaurant={r} lang={lang} />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

function RestaurantCard({ restaurant: r, lang }: { restaurant: Restaurant; lang: string }) {
  return (
    <Link
      to={`/restaurants/${r.id}`}
      className={`bg-white rounded-xl overflow-hidden shadow-sm hover:shadow-md transition-shadow ${!r.isOpen ? 'opacity-60' : ''}`}
    >
      {/* Banner */}
      <div className="h-32 bg-gradient-to-r from-orange-100 to-amber-100 relative">
        {r.bannerUrl ? (
          <img src={r.bannerUrl} alt={r.name} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-5xl">🍛</div>
        )}
        {!r.isOpen && (
          <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
            <span className="bg-white text-gray-700 text-xs font-semibold px-3 py-1 rounded-full">
              {lang === 'fr' ? 'Fermé' : 'Closed'}
            </span>
          </div>
        )}
        {r.isOpen && (
          <div className="absolute top-2 left-2 bg-green-500 text-white text-xs font-medium px-2 py-0.5 rounded-full">
            {lang === 'fr' ? 'Ouvert' : 'Open'}
          </div>
        )}
      </div>

      {/* Info */}
      <div className="p-3">
        <div className="flex items-start justify-between">
          <div>
            <h3 className="font-semibold text-gray-900 text-sm">
              {lang === 'fr' && r.nameFr ? r.nameFr : r.name}
            </h3>
            <p className="text-xs text-gray-500 mt-0.5">
              📍 {r.quartier} — {r.landmark}
            </p>
          </div>
          <div className="flex items-center gap-1 bg-amber-50 px-1.5 py-0.5 rounded">
            <span className="text-xs">⭐</span>
            <span className="text-xs font-medium text-amber-700">
              {r.rating > 0 ? r.rating.toFixed(1) : 'Nouveau'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3 mt-2 text-xs text-gray-500">
          <span>⏱ {r.avgDeliveryTime} min</span>
          <span>🚴 {formatXAF(r.deliveryFee)}</span>
          <span>Min: {formatXAF(r.minOrder)}</span>
        </div>
      </div>
    </Link>
  );
}
