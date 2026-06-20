import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface CartItem {
  menuItemId: string;
  name: string;
  nameFr?: string;
  price: number;
  quantity: number;
  imageUrl?: string;
  notes?: string;
}

interface CartState {
  items: CartItem[];
  restaurantId: string | null;
  restaurantName: string | null;
  deliveryFee: number;
  addItem: (item: CartItem, restaurantId: string, restaurantName: string, deliveryFee: number) => void;
  removeItem: (menuItemId: string) => void;
  updateQuantity: (menuItemId: string, quantity: number) => void;
  updateNotes: (menuItemId: string, notes: string) => void;
  clearCart: () => void;
  subtotal: () => number;
  total: (discount?: number) => number;
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      restaurantId: null,
      restaurantName: null,
      deliveryFee: 0,

      addItem: (item, restaurantId, restaurantName, deliveryFee) => {
        const { items, restaurantId: currentRestaurantId } = get();

        // Different restaurant — clear cart first
        if (currentRestaurantId && currentRestaurantId !== restaurantId) {
          set({ items: [{ ...item, quantity: 1 }], restaurantId, restaurantName, deliveryFee });
          return;
        }

        const existing = items.find((i) => i.menuItemId === item.menuItemId);
        if (existing) {
          set({
            items: items.map((i) =>
              i.menuItemId === item.menuItemId
                ? { ...i, quantity: i.quantity + 1 }
                : i
            ),
          });
        } else {
          set({
            items: [...items, { ...item, quantity: 1 }],
            restaurantId,
            restaurantName,
            deliveryFee,
          });
        }
      },

      removeItem: (menuItemId) =>
        set((state) => ({
          items: state.items.filter((i) => i.menuItemId !== menuItemId),
          ...(state.items.length === 1
            ? { restaurantId: null, restaurantName: null, deliveryFee: 0 }
            : {}),
        })),

      updateQuantity: (menuItemId, quantity) =>
        set((state) => ({
          items:
            quantity <= 0
              ? state.items.filter((i) => i.menuItemId !== menuItemId)
              : state.items.map((i) =>
                  i.menuItemId === menuItemId ? { ...i, quantity } : i
                ),
        })),

      updateNotes: (menuItemId, notes) =>
        set((state) => ({
          items: state.items.map((i) =>
            i.menuItemId === menuItemId ? { ...i, notes } : i
          ),
        })),

      clearCart: () =>
        set({ items: [], restaurantId: null, restaurantName: null, deliveryFee: 0 }),

      subtotal: () => get().items.reduce((sum, i) => sum + i.price * i.quantity, 0),
      total: (discount = 0) => get().subtotal() + get().deliveryFee - discount,
    }),
    { name: 'cameats-cart' }
  )
);
