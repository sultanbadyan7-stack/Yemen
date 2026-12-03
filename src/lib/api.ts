import type {
  CurrencyCode,
  CurrencySettings,
  OrderStatus,
  PaymentStatus,
  ProductVariant,
  ShippingRate,
} from '../types/store';

// In-memory Admin Bearer token (never persisted in localStorage/sessionStorage)
let adminTokenMemory: string | null = null;

export function setAdminToken(token: string | null): void {
  adminTokenMemory = token;
}

export function getAdminToken(): string | null {
  return adminTokenMemory;
}

export function getOrCreateCartSessionId(): string {
  const key = 'saba_cart_session_id';
  try {
    let existing = window.localStorage.getItem(key);
    if (!existing || !/^[a-zA-Z0-9_-]{8,64}$/.test(existing)) {
      existing = `cs_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
      window.localStorage.setItem(key, existing);
    }
    return existing;
  } catch {
    return `cs_session_${Date.now().toString(36)}`;
  }
}

export async function apiRequest<T>(
  url: string,
  options: RequestInit = {},
  includeAdminAuth = false
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body && typeof options.body === 'string') {
    headers.set('Content-Type', 'application/json');
  }
  headers.set('x-cart-session', getOrCreateCartSessionId());

  if (includeAdminAuth && adminTokenMemory) {
    headers.set('Authorization', `Bearer ${adminTokenMemory}`);
  }

  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || 'حدث خطأ أثناء الاتصال بالخادم.');
  }
  return data as T;
}

export function formatPrice(amount: number, currency: CurrencyCode): string {
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: currency === 'SAR' && amount % 1 !== 0 ? 2 : 0,
    maximumFractionDigits: currency === 'SAR' ? 2 : 0,
  }).format(amount);
  return currency === 'SAR' ? `${formatted} ر.س` : `${formatted} ر.ي`;
}

export function getVariantPrice(
  variant: Pick<ProductVariant, 'priceYER' | 'priceSAR'>,
  currency: CurrencyCode,
  currencySettings?: CurrencySettings
): number {
  if (currency === 'SAR') {
    if (currencySettings?.pricingMode === 'exchange_rate' && currencySettings.sarToYerRate > 0) {
      return Math.round((variant.priceYER / currencySettings.sarToYerRate) * 100) / 100;
    }
    return variant.priceSAR;
  }
  return variant.priceYER;
}

export function getShippingFee(
  rate: Pick<ShippingRate, 'feeYER' | 'feeSAR'>,
  currency: CurrencyCode,
  currencySettings?: CurrencySettings
): number {
  if (currency === 'SAR') {
    if (currencySettings?.pricingMode === 'exchange_rate' && currencySettings.sarToYerRate > 0) {
      return Math.round((rate.feeYER / currencySettings.sarToYerRate) * 100) / 100;
    }
    return rate.feeSAR;
  }
  return rate.feeYER;
}

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; tone: 'neutral' | 'gold' | 'success' | 'error'; description: string }
> = {
  new: {
    label: 'طلب جديد',
    tone: 'neutral',
    description: 'تم استلام بيانات الطلب المبدئية.',
  },
  awaiting_payment: {
    label: 'بانتظار تأكيد الدفع',
    tone: 'gold',
    description: 'يلزم سداد القيمة مسبقاً ومراجعة إثبات التحويل.',
  },
  processing: {
    label: 'قيد التجهيز',
    tone: 'gold',
    description: 'تم اعتماد الدفع ويجري تغليف العطور للشحن.',
  },
  shipped: {
    label: 'تم الشحن',
    tone: 'gold',
    description: 'الشحنة في طريقها إلى مدينة العميل.',
  },
  delivered: {
    label: 'تم التسليم',
    tone: 'success',
    description: 'تم تسليم الطلب إلى العميل بنجاح.',
  },
  completed: {
    label: 'مكتمل',
    tone: 'success',
    description: 'اكتملت جميع مراحل الطلب.',
  },
  cancelled: {
    label: 'ملغي',
    tone: 'error',
    description: 'تم إلغاء الطلب.',
  },
};

export const PAYMENT_STATUS_META: Record<
  PaymentStatus,
  { label: string; tone: 'neutral' | 'gold' | 'success' | 'error' }
> = {
  awaiting_payment: { label: 'بانتظار الدفع', tone: 'neutral' },
  awaiting_review: { label: 'بانتظار مراجعة الإثبات', tone: 'gold' },
  confirmed: { label: 'تم تأكيد الدفع', tone: 'success' },
  rejected: { label: 'مرفوض — يرجى إعادة الرفع', tone: 'error' },
  refunded: { label: 'مسترد', tone: 'neutral' },
};

export function formatDateTimeAr(iso: string): string {
  try {
    return new Intl.DateTimeFormat('ar-YE', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}
