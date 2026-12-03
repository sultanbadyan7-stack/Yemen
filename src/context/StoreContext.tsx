import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest } from '../lib/api';
import type {
  CartItem,
  CurrencyCode,
  StorePublicBootstrap,
} from '../types/store';

interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}

interface StoreContextValue {
  bootstrap: StorePublicBootstrap | null;
  loadingBootstrap: boolean;
  bootstrapError: string | null;
  refreshBootstrap: () => Promise<void>;
  currency: CurrencyCode;
  setCurrency: (c: CurrencyCode) => void;
  cart: CartItem[];
  cartLoading: boolean;
  cartDrawerOpen: boolean;
  setCartDrawerOpen: (open: boolean) => void;
  addToCart: (productId: string, variantId: string, quantity?: number) => Promise<boolean>;
  updateCartQuantity: (variantId: string, quantity: number) => Promise<void>;
  removeFromCart: (variantId: string) => Promise<void>;
  clearCart: () => Promise<void>;
  refreshCart: () => Promise<void>;
  wishlist: string[];
  toggleWishlist: (productId: string) => void;
  route: string;
  navigate: (to: string) => void;
  showToast: (text: string, type?: 'success' | 'error' | 'info') => void;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

function normalizeRoute(pathname: string): string {
  if (!pathname || pathname === '') return '/';
  return pathname.startsWith('/') ? pathname : `/${pathname}`;
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [route, setRoute] = useState<string>(() => normalizeRoute(window.location.pathname + window.location.search));
  const [bootstrap, setBootstrap] = useState<StorePublicBootstrap | null>(null);
  const [loadingBootstrap, setLoadingBootstrap] = useState<boolean>(true);
  const [bootstrapError, setBootstrapError] = useState<string | null>(null);

  const [currency, setCurrencyState] = useState<CurrencyCode>(() => {
    try {
      const saved = window.localStorage.getItem('saba_currency');
      return saved === 'SAR' ? 'SAR' : 'YER';
    } catch {
      return 'YER';
    }
  });

  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartLoading, setCartLoading] = useState<boolean>(false);
  const [cartDrawerOpen, setCartDrawerOpen] = useState<boolean>(false);

  const [wishlist, setWishlist] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem('saba_wishlist');
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback((text: string, type: 'success' | 'error' | 'info' = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const navigate = useCallback((to: string) => {
    const target = normalizeRoute(to);
    window.history.pushState({}, '', target);
    setRoute(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setRoute(normalizeRoute(window.location.pathname + window.location.search));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const refreshBootstrap = useCallback(async () => {
    setLoadingBootstrap(true);
    setBootstrapError(null);
    try {
      const data = await apiRequest<StorePublicBootstrap>('/api/bootstrap');
      setBootstrap(data);
      setCurrencyState((prev) => {
        if (prev === 'SAR' && !data.currencies.sarEnabled) return 'YER';
        if (prev === 'YER' && !data.currencies.yerEnabled && data.currencies.sarEnabled) return 'SAR';
        return prev;
      });
    } catch (err) {
      setBootstrapError(err instanceof Error ? err.message : 'تعذر تحميل بيانات المتجر.');
    } finally {
      setLoadingBootstrap(false);
    }
  }, []);

  const refreshCart = useCallback(async () => {
    try {
      const data = await apiRequest<{ items: CartItem[] }>('/api/cart');
      setCart(data.items || []);
    } catch {
      // silent fallback
    }
  }, []);

  useEffect(() => {
    refreshBootstrap();
    refreshCart();
  }, [refreshBootstrap, refreshCart]);

  const setCurrency = useCallback((next: CurrencyCode) => {
    setCurrencyState(next);
    try {
      window.localStorage.setItem('saba_currency', next);
    } catch {
      // ignore
    }
  }, []);

  const addToCart = useCallback(
    async (productId: string, variantId: string, quantity = 1): Promise<boolean> => {
      setCartLoading(true);
      try {
        const data = await apiRequest<{ items: CartItem[] }>('/api/cart', {
          method: 'POST',
          body: JSON.stringify({ productId, variantId, quantity }),
        });
        setCart(data.items);
        setCartDrawerOpen(true);
        showToast('تمت إضافة العطر إلى سلة المشتريات بنجاح.', 'success');
        return true;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'تعذر الإضافة إلى السلة.', 'error');
        return false;
      } finally {
        setCartLoading(false);
      }
    },
    [showToast]
  );

  const updateCartQuantity = useCallback(
    async (variantId: string, quantity: number) => {
      setCartLoading(true);
      try {
        const data = await apiRequest<{ items: CartItem[] }>('/api/cart', {
          method: 'PATCH',
          body: JSON.stringify({ variantId, quantity }),
        });
        setCart(data.items);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'تعذر تحديث الكمية.', 'error');
      } finally {
        setCartLoading(false);
      }
    },
    [showToast]
  );

  const removeFromCart = useCallback(
    async (variantId: string) => {
      await updateCartQuantity(variantId, 0);
      showToast('تم حذف المنتج من السلة.', 'info');
    },
    [updateCartQuantity, showToast]
  );

  const clearCart = useCallback(async () => {
    try {
      await apiRequest('/api/cart', { method: 'DELETE' });
      setCart([]);
    } catch {
      setCart([]);
    }
  }, []);

  const toggleWishlist = useCallback(
    (productId: string) => {
      setWishlist((prev) => {
        const exists = prev.includes(productId);
        const next = exists ? prev.filter((id) => id !== productId) : [...prev, productId];
        try {
          window.localStorage.setItem('saba_wishlist', JSON.stringify(next));
        } catch {
          // ignore
        }
        showToast(exists ? 'تمت الإزالة من المفضلة.' : 'تمت الإضافة إلى المفضلة.', 'info');
        return next;
      });
    },
    [showToast]
  );

  return (
    <StoreContext.Provider
      value={{
        bootstrap,
        loadingBootstrap,
        bootstrapError,
        refreshBootstrap,
        currency,
        setCurrency,
        cart,
        cartLoading,
        cartDrawerOpen,
        setCartDrawerOpen,
        addToCart,
        updateCartQuantity,
        removeFromCart,
        clearCart,
        refreshCart,
        wishlist,
        toggleWishlist,
        route,
        navigate,
        showToast,
        toasts,
        dismissToast,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error('useStore must be used inside StoreProvider');
  }
  return ctx;
}
