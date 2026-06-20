import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { authApi } from '../services/api';
import { useAuthStore } from '../store/auth.store';

export default function LoginPage() {
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [lang, setLang] = useState<'fr' | 'en'>('fr');
  const navigate = useNavigate();
  const setAuth = useAuthStore((s) => s.setAuth);

  const { mutate, isPending } = useMutation({
    mutationFn: () => authApi.login({ phone, password }),
    onSuccess: ({ data }) => {
      setAuth(data.data.user, data.data.token);
      toast.success(lang === 'fr' ? 'Connexion réussie !' : 'Logged in!');
      const role = data.data.user.role;
      if (role === 'RESTAURANT_OWNER') navigate('/restaurant/dashboard');
      else if (role === 'DRIVER') navigate('/driver/dashboard');
      else navigate('/');
    },
    onError: (err: { response?: { data?: { error?: string } } }) => {
      toast.error(err.response?.data?.error || (lang === 'fr' ? 'Erreur de connexion' : 'Login failed'));
    },
  });

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="flex justify-center items-center gap-2 mb-2">
          <span className="text-4xl">🍽️</span>
          <h1 className="text-3xl font-bold text-brand-600">CamEats</h1>
        </div>
        <p className="text-center text-gray-500 text-sm">
          {lang === 'fr' ? 'Livraison de repas au Cameroun' : 'Food delivery in Cameroon'}
        </p>

        <div className="flex justify-center gap-2 mt-3">
          <button
            onClick={() => setLang('fr')}
            className={`px-3 py-1 rounded-full text-xs font-medium ${lang === 'fr' ? 'bg-brand-500 text-white' : 'bg-gray-200 text-gray-600'}`}
          >
            Français
          </button>
          <button
            onClick={() => setLang('en')}
            className={`px-3 py-1 rounded-full text-xs font-medium ${lang === 'en' ? 'bg-brand-500 text-white' : 'bg-gray-200 text-gray-600'}`}
          >
            English
          </button>
        </div>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-4 shadow-sm rounded-xl sm:px-10">
          <h2 className="text-xl font-semibold text-gray-900 mb-6">
            {lang === 'fr' ? 'Se connecter' : 'Sign in'}
          </h2>

          <div className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {lang === 'fr' ? 'Numéro de téléphone' : 'Phone number'}
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+237 6XX XX XX XX"
                className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {lang === 'fr' ? 'Mot de passe' : 'Password'}
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && mutate()}
                className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>

            <button
              onClick={() => mutate()}
              disabled={isPending || !phone || !password}
              className="w-full bg-brand-500 hover:bg-brand-600 disabled:bg-gray-300 text-white font-semibold py-2.5 rounded-lg transition-colors"
            >
              {isPending
                ? (lang === 'fr' ? 'Connexion...' : 'Signing in...')
                : (lang === 'fr' ? 'Se connecter' : 'Sign in')}
            </button>
          </div>

          <p className="mt-6 text-center text-sm text-gray-600">
            {lang === 'fr' ? 'Pas encore de compte ?' : "Don't have an account?"}{' '}
            <Link to="/register" className="text-brand-600 font-medium hover:underline">
              {lang === 'fr' ? "S'inscrire" : 'Sign up'}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
