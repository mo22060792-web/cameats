import axios from 'axios';
import { useAuthStore } from '../store/auth.store';

export const api = axios.create({
  baseURL: '/api',
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (error) => {
    if (error.response?.status === 401) {
      useAuthStore.getState().logout();
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// ─── Auth ────────────────────────────────────────────────────────────
export const authApi = {
  register: (data: RegisterData) => api.post('/auth/register', data),
  login: (data: LoginData) => api.post('/auth/login', data),
  logout: () => api.post('/auth/logout'),
  getMe: () => api.get('/auth/me'),
  updateProfile: (data: Partial<ProfileData>) => api.patch('/auth/me', data),
};

// ─── Restaurants ─────────────────────────────────────────────────────
export const restaurantApi = {
  list: (params?: RestaurantQuery) => api.get('/restaurants', { params }),
  get: (id: string) => api.get(`/restaurants/${id}`),
  create: (data: CreateRestaurantData) => api.post('/restaurants', data),
  update: (id: string, data: Partial<CreateRestaurantData>) => api.patch(`/restaurants/${id}`, data),
  toggleOpen: () => api.post('/restaurants/toggle-open'),
  getMyOrders: (params?: { status?: string; page?: number }) =>
    api.get('/restaurants/my/orders', { params }),
  addCategory: (data: CategoryData) => api.post('/restaurants/my/categories', data),
  addMenuItem: (data: MenuItemData) => api.post('/restaurants/my/items', data),
  updateMenuItem: (itemId: string, data: Partial<MenuItemData>) =>
    api.patch(`/restaurants/my/items/${itemId}`, data),
  deleteMenuItem: (itemId: string) => api.delete(`/restaurants/my/items/${itemId}`),
};

// ─── Orders ──────────────────────────────────────────────────────────
export const orderApi = {
  create: (data: CreateOrderData) => api.post('/orders', data),
  getMyOrders: (params?: { status?: string; page?: number }) =>
    api.get('/orders/my', { params }),
  getOrder: (id: string) => api.get(`/orders/${id}`),
  updateStatus: (id: string, status: string) => api.patch(`/orders/${id}/status`, { status }),
  cancel: (id: string, reason: string) => api.post(`/orders/${id}/cancel`, { reason }),
  review: (id: string, data: ReviewData) => api.post(`/orders/${id}/review`, data),
};

// ─── Addresses ───────────────────────────────────────────────────────
export const addressApi = {
  list: () => api.get('/addresses'),
  create: (data: AddressData) => api.post('/addresses', data),
  update: (id: string, data: Partial<AddressData>) => api.patch(`/addresses/${id}`, data),
  delete: (id: string) => api.delete(`/addresses/${id}`),
};

// ─── Payments ────────────────────────────────────────────────────────
export const paymentApi = {
  getStatus: (orderId: string) => api.get(`/payments/status/${orderId}`),
};

// ─── Types ───────────────────────────────────────────────────────────
export interface RegisterData {
  phone: string;
  name: string;
  email?: string;
  password: string;
  role?: string;
  preferredLang?: string;
}

export interface LoginData {
  phone: string;
  password: string;
}

export interface ProfileData {
  name: string;
  email: string;
  preferredLang: string;
  avatarUrl: string;
}

export interface RestaurantQuery {
  city?: string;
  zone?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export interface CreateRestaurantData {
  name: string;
  nameFr?: string;
  description?: string;
  phone: string;
  whatsapp?: string;
  quartier: string;
  landmark: string;
  city?: string;
  deliveryFee?: number;
  minOrder?: number;
}

export interface CategoryData {
  name: string;
  nameFr?: string;
  sortOrder?: number;
}

export interface MenuItemData {
  categoryId: string;
  name: string;
  nameFr?: string;
  description?: string;
  price: number;
  imageUrl?: string;
  isAvailable?: boolean;
  isPopular?: boolean;
  prepTime?: number;
}

export interface CreateOrderData {
  restaurantId: string;
  items: Array<{ menuItemId: string; quantity: number; notes?: string }>;
  paymentMethod: 'MTN_MOMO' | 'ORANGE_MONEY' | 'CASH';
  addressId?: string;
  specialInstr?: string;
  promoCode?: string;
  momoPhone?: string;
}

export interface ReviewData {
  foodRating: number;
  deliveryRating?: number;
  comment?: string;
}

export interface AddressData {
  label: string;
  quartier: string;
  landmark: string;
  city?: string;
  latitude?: number;
  longitude?: number;
  instructions?: string;
  isDefault?: boolean;
}
