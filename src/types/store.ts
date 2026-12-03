export type CurrencyCode = 'YER' | 'SAR';

export type OrderStatus =
  | 'new'
  | 'awaiting_payment'
  | 'processing'
  | 'shipped'
  | 'delivered'
  | 'completed'
  | 'cancelled';

export type PaymentStatus =
  | 'awaiting_payment'
  | 'awaiting_review'
  | 'confirmed'
  | 'rejected'
  | 'refunded';

export type AdminRole = 'owner' | 'manager';

export interface RoleDefinition {
  id: AdminRole;
  nameAr: string;
  descriptionAr: string;
  permissions: string[];
}

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  active: boolean;
  createdAt: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  image: string;
  sortOrder: number;
  active: boolean;
}

export interface Brand {
  id: string;
  name: string;
  slug: string;
  origin: string;
  active: boolean;
}

export interface ProductImage {
  id: string;
  url: string;
  alt: string;
  isPrimary: boolean;
  sortOrder: number;
}

export interface ProductVariant {
  id: string;
  productId: string;
  sizeLabel: string;
  sku: string;
  priceYER: number;
  priceSAR: number;
  stock: number;
  active: boolean;
}

export interface ProductNotes {
  top: string;
  heart: string;
  base: string;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  categoryId: string;
  brandId: string;
  description: string;
  shortDescription: string;
  concentration: string;
  notes: ProductNotes;
  rating: number | null;
  reviewCount: number;
  isFeatured: boolean;
  isOffer: boolean;
  offerLabel?: string;
  active: boolean;
  archived: boolean;
  images: ProductImage[];
  variants: ProductVariant[];
  createdAt: string;
}

export interface InventoryMovement {
  id: string;
  variantId: string;
  productId: string;
  productName: string;
  sizeLabel: string;
  change: number;
  previousStock: number;
  newStock: number;
  reason: string;
  orderNumber?: string;
  actor: string;
  createdAt: string;
}

export interface PaymentMethod {
  id: string;
  name: string;
  type: 'wallet' | 'exchange' | 'bank';
  accountName: string;
  accountNumber: string;
  instructions: string;
  requiresProof: boolean;
  active: boolean;
}

export interface ShippingRegion {
  id: string;
  name: string;
  active: boolean;
}

export interface ShippingRate {
  id: string;
  regionId: string;
  cityOrArea: string;
  feeYER: number;
  feeSAR: number;
  estimatedDays: string;
  active: boolean;
}

export interface CurrencySettings {
  defaultCurrency: CurrencyCode;
  pricingMode: 'independent' | 'exchange_rate';
  sarToYerRate: number;
  yerEnabled: boolean;
  sarEnabled: boolean;
}

export interface StoreSettings {
  storeName: string;
  storeTagline: string;
  announcementText: string;
  phone: string;
  whatsapp: string;
  email: string;
  address: string;
  workingHours: string;
  returnPolicyNote: string;
}

export interface CartItem {
  id: string;
  productId: string;
  variantId: string;
  productName: string;
  productSlug: string;
  image: string;
  sizeLabel: string;
  unitPriceYER: number;
  unitPriceSAR: number;
  quantity: number;
  maxStock: number;
}

export interface CartState {
  sessionId: string;
  items: CartItem[];
}

export interface OrderItemSnapshot {
  id: string;
  productId: string;
  variantId: string;
  productName: string;
  sizeLabel: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface OrderStatusHistoryEntry {
  id: string;
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  note: string;
  actor: string;
  createdAt: string;
}

export interface PaymentSubmission {
  id: string;
  orderId: string;
  orderNumber: string;
  paymentMethodId: string;
  paymentMethodName: string;
  receiptImageUrl: string;
  transferReference: string;
  senderNote: string;
  status: 'awaiting_review' | 'approved' | 'rejected';
  reviewNote: string;
  reviewedBy?: string;
  reviewedAt?: string;
  submittedAt: string;
}

export interface CustomerSnapshot {
  fullName: string;
  phone: string;
  regionId: string;
  regionName: string;
  rateId: string;
  cityOrArea: string;
  addressDetails: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  trackingToken: string;
  customer: CustomerSnapshot;
  currency: CurrencyCode;
  exchangeRateAtCreation: number;
  subtotal: number;
  shippingFee: number;
  total: number;
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  selectedPaymentMethodId?: string;
  selectedPaymentMethodName?: string;
  shipmentNumber?: string;
  carrierName?: string;
  items: OrderItemSnapshot[];
  statusHistory: OrderStatusHistoryEntry[];
  paymentSubmissions: PaymentSubmission[];
  createdAt: string;
  updatedAt: string;
}

export interface StorePublicBootstrap {
  settings: StoreSettings;
  currencies: CurrencySettings;
  categories: Category[];
  brands: Brand[];
  paymentMethods: PaymentMethod[];
  shippingRegions: ShippingRegion[];
  shippingRates: ShippingRate[];
}

export interface AdminDashboardStats {
  totalOrders: number;
  pendingReviewCount: number;
  processingOrdersCount: number;
  activeProductsCount: number;
  lowStockVariantsCount: number;
  confirmedRevenueYER: number;
  confirmedRevenueSAR: number;
}
