import { useAuthStore } from '../store/auth.store';

type Lang = 'fr' | 'en';

// Usage: t('Commande créée', 'Order created')
export function t(fr: string, en: string): string {
  const lang = useAuthStore.getState().user?.preferredLang ?? 'fr';
  return lang === 'en' ? en : fr;
}

// For bilingual fields from API: t_field(item, 'name') => item.nameFr or item.name
export function t_field<T extends Record<string, unknown>>(
  obj: T,
  field: string
): string {
  const lang: Lang = useAuthStore.getState().user?.preferredLang ?? 'fr';
  const frField = `${field}Fr` as keyof T;
  if (lang === 'fr' && obj[frField]) return obj[frField] as string;
  return (obj[field as keyof T] as string) || '';
}

export function formatXAF(amount: number): string {
  return `${amount.toLocaleString('fr-FR')} FCFA`;
}

export function formatPhone(phone: string): string {
  // Cameroon: +237 6XX XX XX XX
  const clean = phone.replace(/\D/g, '');
  if (clean.startsWith('237') && clean.length === 12) {
    return `+237 ${clean.slice(3, 4)} ${clean.slice(4, 6)} ${clean.slice(6, 8)} ${clean.slice(8, 10)} ${clean.slice(10, 12)}`;
  }
  return phone;
}
