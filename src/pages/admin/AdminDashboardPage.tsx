import React, { useCallback, useEffect, useState } from 'react';
import {
  Archive,
  Boxes,
  Check,
  Coins,
  CreditCard,
  Eye,
  FolderTree,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Package,
  Plus,
  ReceiptText,
  Scale,
  Settings,
  ShoppingCart,
  Trash2,
  X,
} from 'lucide-react';
import { StatusLabel } from '../../components/StatusBadge';
import { useStore } from '../../context/StoreContext';
import {
  ORDER_STATUS_META,
  PAYMENT_STATUS_META,
  apiRequest,
  formatDateTimeAr,
  formatPrice,
  getAdminToken,
  setAdminToken,
} from '../../lib/api';
import type {
  AdminDashboardStats,
  AdminUser,
  Brand,
  Category,
  CurrencySettings,
  InventoryMovement,
  Order,
  OrderStatus,
  PaymentMethod,
  PaymentSubmission,
  Product,
  RoleDefinition,
  ShippingRate,
  ShippingRegion,
  StoreSettings,
} from '../../types/store';
import { AdminAuthScreen, type AuthenticatedAdminUser } from './AdminAuthScreen';

type AdminTab =
  | 'overview'
  | 'products'
  | 'variants'
  | 'categories'
  | 'inventory'
  | 'orders'
  | 'proofs'
  | 'payment_methods'
  | 'shipping'
  | 'currencies'
  | 'settings';

interface AdminOverviewPayload {
  stats: AdminDashboardStats;
  products: Product[];
  categories: Category[];
  brands: Brand[];
  inventoryMovements: InventoryMovement[];
  orders: Order[];
  paymentSubmissions: PaymentSubmission[];
  paymentMethods: PaymentMethod[];
  shippingRegions: ShippingRegion[];
  shippingRates: ShippingRate[];
  currencies: CurrencySettings;
  settings: StoreSettings;
  roles: RoleDefinition[];
  users: AdminUser[];
}

export function AdminDashboardPage() {
  const { navigate, refreshBootstrap, showToast } = useStore();
  const [user, setUser] = useState<AuthenticatedAdminUser | null>(null);
  const [tab, setTab] = useState<AdminTab>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [data, setData] = useState<AdminOverviewPayload | null>(null);
  const [loading, setLoading] = useState(false);

  // Modals / forms state
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [orderStatusDraft, setOrderStatusDraft] = useState<OrderStatus>('processing');
  const [shipmentDraft, setShipmentDraft] = useState('');
  const [carrierDraft, setCarrierDraft] = useState('');
  const [orderNoteDraft, setOrderNoteDraft] = useState('');

  const [reviewSubmission, setReviewSubmission] = useState<PaymentSubmission | null>(null);
  const [reviewNoteDraft, setReviewNoteDraft] = useState('');

  const [newProductOpen, setNewProductOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [prodForm, setProdForm] = useState({
    name: '',
    categoryId: '',
    brandId: '',
    shortDescription: '',
    description: '',
    concentration: 'Eau de Parfum',
    notesTop: '',
    notesHeart: '',
    notesBase: '',
    isFeatured: true,
    isOffer: false,
    offerLabel: '',
    imageUrl: '/src/assets/images/perfume_obsidian_amber_1796290642534.jpg',
    firstSizeLabel: '50 مل',
    firstPriceYER: 20000,
    firstPriceSAR: 145,
    firstStock: 10,
  });

  // Variant addition form
  const [variantProductId, setVariantProductId] = useState('');
  const [variantForm, setVariantForm] = useState({
    sizeLabel: '100 مل',
    sku: '',
    priceYER: 30000,
    priceSAR: 215,
    stock: 10,
  });

  // Inventory adjustment form
  const [invVariantId, setInvVariantId] = useState('');
  const [invDelta, setInvDelta] = useState(5);
  const [invReason, setInvReason] = useState('توريد مخزون جديد');

  // Category & Brand forms
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [brandName, setBrandName] = useState('');
  const [brandOrigin, setBrandOrigin] = useState('اليمن');

  // Payment method form
  const [pmForm, setPmForm] = useState({
    name: '',
    type: 'wallet' as 'wallet' | 'exchange' | 'bank',
    accountName: '',
    accountNumber: '',
    instructions: '',
  });

  // Shipping forms
  const [regionName, setRegionName] = useState('');
  const [rateForm, setRateForm] = useState({
    regionId: '',
    cityOrArea: '',
    feeYER: 2000,
    feeSAR: 15,
    estimatedDays: '2–3 أيام عمل',
  });

  // Currencies & Store settings drafts
  const [currDraft, setCurrDraft] = useState<CurrencySettings | null>(null);
  const [settingsDraft, setSettingsDraft] = useState<StoreSettings | null>(null);

  // Add manager form
  const [newUserForm, setNewUserForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'manager' as 'owner' | 'manager',
  });

  const loadOverview = useCallback(async () => {
    if (!getAdminToken()) return;
    setLoading(true);
    try {
      const payload = await apiRequest<AdminOverviewPayload>('/api/admin/overview', {}, true);
      setData(payload);
      setCurrDraft(payload.currencies);
      setSettingsDraft(payload.settings);
      if (!variantProductId && payload.products[0]) setVariantProductId(payload.products[0].id);
      if (!rateForm.regionId && payload.shippingRegions[0]) {
        setRateForm((r) => ({ ...r, regionId: payload.shippingRegions[0].id }));
      }
      if (!prodForm.categoryId && payload.categories[0]) {
        setProdForm((f) => ({
          ...f,
          categoryId: payload.categories[0].id,
          brandId: payload.brands[0]?.id || '',
        }));
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر تحميل بيانات الإدارة.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    if (getAdminToken()) {
      apiRequest<{ user: AuthenticatedAdminUser }>('/api/admin/me', {}, true)
        .then((res) => {
          setUser(res.user);
          loadOverview();
        })
        .catch(() => {
          setAdminToken(null);
          setUser(null);
        });
    }
  }, [loadOverview]);

  if (!user) {
    return (
      <AdminAuthScreen
        onAuthenticated={(u) => {
          setUser(u);
          loadOverview();
        }}
      />
    );
  }

  const isOwner = user.role === 'owner';

  const navItems: Array<{ id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }>; ownerOnly?: boolean }> = [
    { id: 'overview', label: 'لوحة المعلومات', icon: LayoutDashboard },
    { id: 'orders', label: 'إدارة الطلبات', icon: ShoppingCart },
    { id: 'proofs', label: 'مراجعة إثباتات الدفع', icon: ReceiptText },
    { id: 'products', label: 'إدارة المنتجات', icon: Package },
    { id: 'variants', label: 'الأحجام والأسعار', icon: Scale },
    { id: 'categories', label: 'التصنيفات والعلامات', icon: FolderTree },
    { id: 'inventory', label: 'إدارة المخزون', icon: Boxes },
    { id: 'shipping', label: 'المحافظات والتوصيل', icon: MapPin },
    { id: 'payment_methods', label: 'وسائل الدفع', icon: CreditCard, ownerOnly: true },
    { id: 'currencies', label: 'إعدادات العملات', icon: Coins, ownerOnly: true },
    { id: 'settings', label: 'إعدادات المتجر والصلاحيات', icon: Settings, ownerOnly: true },
  ];

  const handleLogout = () => {
    setAdminToken(null);
    setUser(null);
    setData(null);
  };

  // Action Handlers
  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingProduct) {
        await apiRequest(`/api/admin/products/${editingProduct.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            name: prodForm.name,
            categoryId: prodForm.categoryId,
            brandId: prodForm.brandId,
            shortDescription: prodForm.shortDescription,
            description: prodForm.description,
            concentration: prodForm.concentration,
            notes: { top: prodForm.notesTop, heart: prodForm.notesHeart, base: prodForm.notesBase },
            isFeatured: prodForm.isFeatured,
            isOffer: prodForm.isOffer,
            offerLabel: prodForm.offerLabel,
          }),
        }, true);
        showToast('تم تحديث بيانات العطر.', 'success');
      } else {
        await apiRequest('/api/admin/products', {
          method: 'POST',
          body: JSON.stringify({
            name: prodForm.name,
            categoryId: prodForm.categoryId,
            brandId: prodForm.brandId,
            shortDescription: prodForm.shortDescription,
            description: prodForm.description,
            concentration: prodForm.concentration,
            notes: { top: prodForm.notesTop, heart: prodForm.notesHeart, base: prodForm.notesBase },
            isFeatured: prodForm.isFeatured,
            isOffer: prodForm.isOffer,
            offerLabel: prodForm.offerLabel,
            images: [{ id: `img-${Date.now()}`, url: prodForm.imageUrl, alt: prodForm.name, isPrimary: true, sortOrder: 1 }],
            variants: [
              {
                sizeLabel: prodForm.firstSizeLabel,
                sku: `SBA-${Date.now().toString().slice(-4)}`,
                priceYER: Number(prodForm.firstPriceYER),
                priceSAR: Number(prodForm.firstPriceSAR),
                stock: Number(prodForm.firstStock),
                active: true,
              },
            ],
          }),
        }, true);
        showToast('تمت إضافة العطر الجديد.', 'success');
      }
      setNewProductOpen(false);
      setEditingProduct(null);
      await loadOverview();
      await refreshBootstrap();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر حفظ المنتج.', 'error');
    }
  };

  const handleDeleteProduct = async (productId: string) => {
    try {
      const res = await apiRequest<{ message: string }>(`/api/admin/products/${productId}`, { method: 'DELETE' }, true);
      showToast(res.message, 'info');
      await loadOverview();
      await refreshBootstrap();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر تنفيذ العملية.', 'error');
    }
  };

  const handleAddVariant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!variantProductId) return;
    try {
      await apiRequest(`/api/admin/products/${variantProductId}/variants`, {
        method: 'POST',
        body: JSON.stringify(variantForm),
      }, true);
      showToast('تمت إضافة الحجم بنجاح.', 'success');
      await loadOverview();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر إضافة الحجم.', 'error');
    }
  };

  const handleAdjustInventory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!invVariantId) return;
    try {
      await apiRequest('/api/admin/inventory/adjust', {
        method: 'POST',
        body: JSON.stringify({ variantId: invVariantId, delta: invDelta, reason: invReason }),
      }, true);
      showToast('تم تحديث المخزون وتسجيل الحركة.', 'success');
      await loadOverview();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر تعديل المخزون.', 'error');
    }
  };

  const handleOrderUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;
    try {
      const res = await apiRequest<{ order: Order }>(`/api/admin/orders/${selectedOrder.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          orderStatus: orderStatusDraft,
          shipmentNumber: shipmentDraft,
          carrierName: carrierDraft,
          note: orderNoteDraft,
        }),
      }, true);
      setSelectedOrder(res.order);
      showToast('تم تحديث حالة الطلب.', 'success');
      await loadOverview();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر تحديث الطلب.', 'error');
    }
  };

  const handleReviewProof = async (decision: 'approved' | 'rejected') => {
    if (!reviewSubmission) return;
    try {
      await apiRequest(`/api/admin/payments/${reviewSubmission.id}/review`, {
        method: 'POST',
        body: JSON.stringify({ decision, reviewNote: reviewNoteDraft }),
      }, true);
      showToast(decision === 'approved' ? 'تم اعتماد الدفع وتحويل الطلب للتجهيز.' : 'تم رفض إثبات الدفع.', 'success');
      setReviewSubmission(null);
      setReviewNoteDraft('');
      await loadOverview();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر مراجعة الإثبات.', 'error');
    }
  };

  const adminToken = getAdminToken() || '';

  return (
    <div className="min-h-screen bg-[#F7F4EF] text-[#171717] flex">
      {/* Sidebar (Desktop) */}
      <aside className="hidden lg:flex w-64 bg-[#171717] text-[#F7F4EF] flex-col shrink-0 border-l border-[#C5A46D]/20">
        <div className="px-6 py-5 border-b border-[#FFFFFF]/10">
          <p className="text-lg font-bold text-[#C5A46D]">{data?.settings.storeName || 'دار سبأ للعطور'}</p>
          <p className="text-xs text-[#F7F4EF]/65 mt-0.5">
            {user.name} · {isOwner ? 'صاحب المتجر' : 'المدير'}
          </p>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto" aria-label="قائمة الإدارة">
          {navItems
            .filter((item) => !item.ownerOnly || isOwner)
            .map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-[10px] text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-[#C5A46D] text-[#171717]'
                      : 'text-[#F7F4EF]/80 hover:bg-[#FFFFFF]/10'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                  {item.id === 'proofs' && (data?.stats.pendingReviewCount || 0) > 0 && (
                    <span className="mr-auto text-[11px] font-bold tabular-nums opacity-90">
                      ({data?.stats.pendingReviewCount})
                    </span>
                  )}
                </button>
              );
            })}
        </nav>

        <div className="p-3 border-t border-[#FFFFFF]/10 space-y-1.5">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="w-full px-3.5 py-2 rounded-[10px] text-xs font-semibold text-[#F7F4EF]/80 hover:bg-[#FFFFFF]/10 text-right"
          >
            معاينة واجهة المتجر
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-2 px-3.5 py-2 rounded-[10px] text-xs font-semibold text-[#C83C3C] hover:bg-[#C83C3C]/15"
          >
            <LogOut className="w-4 h-4" />
            <span>تسجيل الخروج</span>
          </button>
        </div>
      </aside>

      {/* Main Viewport */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="bg-[#FFFFFF] border-b border-[#171717]/10 px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen((v) => !v)}
              aria-label="فتح قائمة الإدارة"
              className="lg:hidden w-10 h-10 rounded-[10px] border border-[#171717]/15 flex items-center justify-center"
            >
              {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <h1 className="text-base sm:text-lg font-bold text-[#171717]">
              {navItems.find((i) => i.id === tab)?.label}
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadOverview}
              className="px-3 py-1.5 rounded-[10px] border border-[#171717]/15 text-xs font-semibold hover:border-[#C5A46D]"
            >
              تحديث البيانات
            </button>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="lg:hidden px-3 py-1.5 rounded-[10px] bg-[#171717] text-[#FFFFFF] text-xs font-semibold"
            >
              المتجر
            </button>
          </div>
        </header>

        {/* Mobile Admin Nav Drawer */}
        {mobileNavOpen && (
          <nav className="lg:hidden bg-[#171717] text-[#F7F4EF] p-3 grid grid-cols-2 gap-1.5">
            {navItems
              .filter((item) => !item.ownerOnly || isOwner)
              .map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setTab(item.id);
                    setMobileNavOpen(false);
                  }}
                  className={`px-3 py-2 rounded-[10px] text-xs font-semibold text-right ${
                    tab === item.id ? 'bg-[#C5A46D] text-[#171717]' : 'bg-[#FFFFFF]/5 text-[#F7F4EF]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            <button
              type="button"
              onClick={handleLogout}
              className="col-span-2 px-3 py-2 rounded-[10px] text-xs font-semibold text-[#C83C3C] bg-[#C83C3C]/10 text-center"
            >
              تسجيل الخروج
            </button>
          </nav>
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-6">
          {loading && !data ? (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-28 bg-[#FFFFFF] rounded-[14px] border border-[#171717]/10 animate-pulse" />
              ))}
            </div>
          ) : (
            data && (
              <>
                {/* 1. OVERVIEW */}
                {tab === 'overview' && (
                  <div className="space-y-6">
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                      <div className="bg-[#FFFFFF] rounded-[14px] border border-[#171717]/10 p-5">
                        <span className="text-xs text-[#777777]">إجمالي الطلبات</span>
                        <p className="text-2xl font-bold text-[#171717] mt-1 tabular-nums">{data.stats.totalOrders}</p>
                      </div>
                      <div className="bg-[#FFFFFF] rounded-[14px] border border-[#171717]/10 p-5">
                        <span className="text-xs text-[#777777]">إثباتات بانتظار المراجعة</span>
                        <p className="text-2xl font-bold text-[#A6864E] mt-1 tabular-nums">{data.stats.pendingReviewCount}</p>
                      </div>
                      <div className="bg-[#FFFFFF] rounded-[14px] border border-[#171717]/10 p-5">
                        <span className="text-xs text-[#777777]">مبيعات مؤكدة (ر.ي)</span>
                        <p className="text-xl font-bold text-[#25834B] mt-1 tabular-nums">
                          {formatPrice(data.stats.confirmedRevenueYER, 'YER')}
                        </p>
                      </div>
                      <div className="bg-[#FFFFFF] rounded-[14px] border border-[#171717]/10 p-5">
                        <span className="text-xs text-[#777777]">مبيعات مؤكدة (ر.س)</span>
                        <p className="text-xl font-bold text-[#25834B] mt-1 tabular-nums">
                          {formatPrice(data.stats.confirmedRevenueSAR, 'SAR')}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      <div className="bg-[#FFFFFF] rounded-[14px] border border-[#171717]/10 p-5 space-y-4">
                        <div className="flex items-center justify-between">
                          <h2 className="text-base font-bold">أحدث الطلبات</h2>
                          <button type="button" onClick={() => setTab('orders')} className="text-xs font-semibold text-[#A6864E]">
                            عرض الكل
                          </button>
                        </div>
                        {data.orders.length === 0 ? (
                          <p className="text-xs text-[#777777] py-6 text-center">لا توجد طلبات مسجلة حتى الآن.</p>
                        ) : (
                          <div className="space-y-2.5">
                            {data.orders.slice(0, 5).map((o) => (
                              <div key={o.id} className="p-3 rounded-[10px] bg-[#F7F4EF] flex items-center justify-between gap-3 text-xs">
                                <div>
                                  <p className="font-bold tabular-nums">{o.orderNumber} · {o.customer.fullName}</p>
                                  <p className="text-[#777777]">{o.customer.regionName}</p>
                                </div>
                                <div className="text-left">
                                  <p className="font-bold tabular-nums">{formatPrice(o.total, o.currency)}</p>
                                  <span className="text-[11px] text-[#777777]">{PAYMENT_STATUS_META[o.paymentStatus].label}</span>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="bg-[#FFFFFF] rounded-[14px] border border-[#171717]/10 p-5 space-y-4">
                        <div className="flex items-center justify-between">
                          <h2 className="text-base font-bold">تنبيهات انخفاض المخزون (≤ 5)</h2>
                          <button type="button" onClick={() => setTab('inventory')} className="text-xs font-semibold text-[#A6864E]">
                            إدارة المخزون
                          </button>
                        </div>
                        <div className="space-y-2">
                          {data.products
                            .filter((p) => !p.archived)
                            .flatMap((p) =>
                              p.variants
                                .filter((v) => v.active && v.stock <= 5)
                                .map((v) => ({ product: p, variant: v }))
                            )
                            .slice(0, 6)
                            .map(({ product, variant }) => (
                              <div key={variant.id} className="p-3 rounded-[10px] bg-[#F7F4EF] flex items-center justify-between text-xs">
                                <span className="font-semibold">
                                  {product.name} ({variant.sizeLabel})
                                </span>
                                <StatusLabel label={`متبقي ${variant.stock}`} tone={variant.stock === 0 ? 'error' : 'gold'} />
                              </div>
                            ))}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* 2. PRODUCTS MANAGEMENT */}
                {tab === 'products' && (
                  <div className="space-y-5">
                    <div className="flex items-center justify-between">
                      <p className="text-sm text-[#777777]">إضافة وتعديل العطور (المنتجات المرتبطة بطلبات تُؤرشف ولا تُحذف فعلياً)</p>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingProduct(null);
                          setNewProductOpen(true);
                        }}
                        className="px-4 py-2.5 rounded-[12px] bg-[#171717] text-[#FFFFFF] text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#C5A46D] hover:text-[#171717]"
                      >
                        <Plus className="w-4 h-4" />
                        <span>إضافة عطر جديد</span>
                      </button>
                    </div>

                    {(newProductOpen || editingProduct) && (
                      <form onSubmit={handleSaveProduct} className="bg-[#FFFFFF] rounded-[14px] border border-[#C5A46D]/40 p-6 space-y-4">
                        <div className="flex items-center justify-between">
                          <h2 className="text-base font-bold">{editingProduct ? `تعديل: ${editingProduct.name}` : 'إضافة عطر جديد'}</h2>
                          <button
                            type="button"
                            onClick={() => {
                              setNewProductOpen(false);
                              setEditingProduct(null);
                            }}
                            className="text-xs text-[#777777]"
                          >
                            إلغاء
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                          <input
                            type="text"
                            required
                            placeholder="اسم العطر"
                            value={prodForm.name}
                            onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })}
                            className="px-3 py-2 text-sm bg-[#F7F4EF] border border-[#171717]/15 rounded-[10px]"
                          />
                          <select
                            value={prodForm.categoryId}
                            onChange={(e) => setProdForm({ ...prodForm, categoryId: e.target.value })}
                            className="px-3 py-2 text-sm bg-[#F7F4EF] border border-[#171717]/15 rounded-[10px]"
                          >
                            {data.categories.map((c) => (
                              <option key={c.id} value={c.id}>{c.name}</option>
                            ))}
                          </select>
                          <select
                            value={prodForm.brandId}
                            onChange={(e) => setProdForm({ ...prodForm, brandId: e.target.value })}
                            className="px-3 py-2 text-sm bg-[#F7F4EF] border border-[#171717]/15 rounded-[10px]"
                          >
                            {data.brands.map((b) => (
                              <option key={b.id} value={b.id}>{b.name}</option>
                            ))}
                          </select>
                        </div>

                        <input
                          type="text"
                          placeholder="وصف مختصر"
                          value={prodForm.shortDescription}
                          onChange={(e) => setProdForm({ ...prodForm, shortDescription: e.target.value })}
                          className="w-full px-3 py-2 text-sm bg-[#F7F4EF] border border-[#171717]/15 rounded-[10px]"
                        />

                        <textarea
                          rows={2}
                          placeholder="الوصف الكامل للعطر"
                          value={prodForm.description}
                          onChange={(e) => setProdForm({ ...prodForm, description: e.target.value })}
                          className="w-full px-3 py-2 text-sm bg-[#F7F4EF] border border-[#171717]/15 rounded-[10px]"
                        />

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <input
                            type="text"
                            placeholder="المكونات الافتتاحية"
                            value={prodForm.notesTop}
                            onChange={(e) => setProdForm({ ...prodForm, notesTop: e.target.value })}
                            className="px-3 py-2 text-xs bg-[#F7F4EF] border border-[#171717]/15 rounded-[10px]"
                          />
                          <input
                            type="text"
                            placeholder="قلب العطر"
                            value={prodForm.notesHeart}
                            onChange={(e) => setProdForm({ ...prodForm, notesHeart: e.target.value })}
                            className="px-3 py-2 text-xs bg-[#F7F4EF] border border-[#171717]/15 rounded-[10px]"
                          />
                          <input
                            type="text"
                            placeholder="قاعدة العطر"
                            value={prodForm.notesBase}
                            onChange={(e) => setProdForm({ ...prodForm, notesBase: e.target.value })}
                            className="px-3 py-2 text-xs bg-[#F7F4EF] border border-[#171717]/15 rounded-[10px]"
                          />
                        </div>

                        {!editingProduct && (
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-[#171717]/10">
                            <input
                              type="text"
                              placeholder="الحجم الأول (مثال: 50 مل)"
                              value={prodForm.firstSizeLabel}
                              onChange={(e) => setProdForm({ ...prodForm, firstSizeLabel: e.target.value })}
                              className="px-3 py-2 text-xs bg-[#F7F4EF] border border-[#171717]/15 rounded-[10px]"
                            />
                            <input
                              type="number"
                              placeholder="السعر (YER)"
                              value={prodForm.firstPriceYER}
                              onChange={(e) => setProdForm({ ...prodForm, firstPriceYER: Number(e.target.value) })}
                              className="px-3 py-2 text-xs bg-[#F7F4EF] border border-[#171717]/15 rounded-[10px] tabular-nums"
                            />
                            <input
                              type="number"
                              placeholder="السعر (SAR)"
                              value={prodForm.firstPriceSAR}
                              onChange={(e) => setProdForm({ ...prodForm, firstPriceSAR: Number(e.target.value) })}
                              className="px-3 py-2 text-xs bg-[#F7F4EF] border border-[#171717]/15 rounded-[10px] tabular-nums"
                            />
                            <input
                              type="number"
                              placeholder="المخزون الأولي"
                              value={prodForm.firstStock}
                              onChange={(e) => setProdForm({ ...prodForm, firstStock: Number(e.target.value) })}
                              className="px-3 py-2 text-xs bg-[#F7F4EF] border border-[#171717]/15 rounded-[10px] tabular-nums"
                            />
                          </div>
                        )}

                        <div className="flex flex-wrap items-center gap-4 text-xs">
                          <label className="inline-flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={prodForm.isFeatured}
                              onChange={(e) => setProdForm({ ...prodForm, isFeatured: e.target.checked })}
                            />
                            <span>عطر مميز في الرئيسية</span>
                          </label>
                          <label className="inline-flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={prodForm.isOffer}
                              onChange={(e) => setProdForm({ ...prodForm, isOffer: e.target.checked })}
                            />
                            <span>ضمن عروض المتجر</span>
                          </label>
                        </div>

                        <button
                          type="submit"
                          className="px-5 py-2.5 rounded-[10px] bg-[#171717] text-[#FFFFFF] text-xs font-bold hover:bg-[#C5A46D] hover:text-[#171717]"
                        >
                          حفظ المنتج
                        </button>
                      </form>
                    )}

                    <div className="bg-[#FFFFFF] rounded-[14px] border border-[#171717]/10 overflow-x-auto">
                      <table className="w-full text-right text-xs">
                        <thead className="bg-[#F7F4EF] border-b border-[#171717]/10 text-[#777777]">
                          <tr>
                            <th className="p-3.5 font-bold">العطر</th>
                            <th className="p-3.5 font-bold">التصنيف</th>
                            <th className="p-3.5 font-bold">الأحجام</th>
                            <th className="p-3.5 font-bold">الحالة</th>
                            <th className="p-3.5 font-bold">إجراءات</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#171717]/8">
                          {data.products.map((p) => (
                            <tr key={p.id} className="hover:bg-[#F7F4EF]/50">
                              <td className="p-3.5 font-bold text-[#171717]">{p.name}</td>
                              <td className="p-3.5 text-[#777777]">{data.categories.find((c) => c.id === p.categoryId)?.name}</td>
                              <td className="p-3.5 tabular-nums">{p.variants.length}</td>
                              <td className="p-3.5">
                                {p.archived ? (
                                  <StatusLabel label="مؤرشف" tone="neutral" />
                                ) : p.active ? (
                                  <StatusLabel label="مفعّل" tone="success" />
                                ) : (
                                  <StatusLabel label="معطّل" tone="error" />
                                )}
                              </td>
                              <td className="p-3.5 flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingProduct(p);
                                    setProdForm({
                                      name: p.name,
                                      categoryId: p.categoryId,
                                      brandId: p.brandId,
                                      shortDescription: p.shortDescription,
                                      description: p.description,
                                      concentration: p.concentration,
                                      notesTop: p.notes.top,
                                      notesHeart: p.notes.heart,
                                      notesBase: p.notes.base,
                                      isFeatured: p.isFeatured,
                                      isOffer: p.isOffer,
                                      offerLabel: p.offerLabel || '',
                                      imageUrl: p.images[0]?.url || '',
                                      firstSizeLabel: '50 مل',
                                      firstPriceYER: 20000,
                                      firstPriceSAR: 145,
                                      firstStock: 10,
                                    });
                                  }}
                                  className="px-2.5 py-1 rounded border border-[#171717]/15 font-semibold hover:border-[#C5A46D]"
                                >
                                  تعديل
                                </button>
                                {!p.archived && (
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteProduct(p.id)}
                                    className="px-2.5 py-1 rounded border border-[#C83C3C]/30 text-[#C83C3C] font-semibold inline-flex items-center gap-1"
                                  >
                                    <Archive className="w-3 h-3" />
                                    <span>حذف / أرشفة</span>
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* 3. VARIANTS & PRICING */}
                {tab === 'variants' && (
                  <div className="space-y-6">
                    <form onSubmit={handleAddVariant} className="bg-[#FFFFFF] rounded-[14px] border border-[#171717]/10 p-5 space-y-4">
                      <h2 className="text-base font-bold">إضافة حجم وسعر مستقل لعطر</h2>
                      <div className="grid grid-cols-1 sm:grid-cols-6 gap-3">
                        <select
                          value={variantProductId}
                          onChange={(e) => setVariantProductId(e.target.value)}
                          className="sm:col-span-2 px-3 py-2 text-xs bg-[#F7F4EF] border border-[#171717]/15 rounded-[10px]"
                        >
                          {data.products.filter((p) => !p.archived).map((p) => (
                            <option key={p.id} value={p.id}>{p.name}</option>
                          ))}
                        </select>
                        <input
                          type="text"
                          required
                          placeholder="الحجم (مثال: 100 مل)"
                          value={variantForm.sizeLabel}
                          onChange={(e) => setVariantForm({ ...variantForm, sizeLabel: e.target.value })}
                          className="px-3 py-2 text-xs bg-[#F7F4EF] border border-[#171717]/15 rounded-[10px]"
                        />
                        <input
                          type="number"
                          required
                          placeholder="السعر YER"
                          value={variantForm.priceYER}
                          onChange={(e) => setVariantForm({ ...variantForm, priceYER: Number(e.target.value) })}
                          className="px-3 py-2 text-xs bg-[#F7F4EF] border border-[#171717]/15 rounded-[10px] tabular-nums"
                        />
                        <input
                          type="number"
                          required
                          placeholder="السعر SAR"
                          value={variantForm.priceSAR}
                          onChange={(e) => setVariantForm({ ...variantForm, priceSAR: Number(e.target.value) })}
                          className="px-3 py-2 text-xs bg-[#F7F4EF] border border-[#171717]/15 rounded-[10px] tabular-nums"
                        />
                        <button
                          type="submit"
                          className="px-4 py-2 rounded-[10px] bg-[#171717] text-[#FFFFFF] text-xs font-bold hover:bg-[#C5A46D] hover:text-[#171717]"
                        >
                          إضافة الحجم
                        </button>
                      </div>
                    </form>

                    <div className="bg-[#FFFFFF] rounded-[14px] border border-[#171717]/10 overflow-x-auto">
                      <table className="w-full text-right text-xs">
                        <thead className="bg-[#F7F4EF] border-b border-[#171717]/10 text-[#777777]">
                          <tr>
                            <th className="p-3.5">العطر</th>
                            <th className="p-3.5">الحجم</th>
                            <th className="p-3.5">SKU</th>
                            <th className="p-3.5">السعر (ر.ي)</th>
                            <th className="p-3.5">السعر (ر.س)</th>
                            <th className="p-3.5">المخزون</th>
                            <th className="p-3.5">الحالة</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#171717]/8">
                          {data.products
                            .filter((p) => !p.archived)
                            .flatMap((p) =>
                              p.variants.map((v) => (
                                <tr key={v.id}>
                                  <td className="p-3.5 font-bold">{p.name}</td>
                                  <td className="p-3.5">{v.sizeLabel}</td>
                                  <td className="p-3.5 tabular-nums text-[#777777]">{v.sku}</td>
                                  <td className="p-3.5 tabular-nums font-semibold">{formatPrice(v.priceYER, 'YER')}</td>
                                  <td className="p-3.5 tabular-nums font-semibold">{formatPrice(v.priceSAR, 'SAR')}</td>
                                  <td className="p-3.5 tabular-nums font-bold">{v.stock}</td>
                                  <td className="p-3.5">
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        await apiRequest(`/api/admin/variants/${v.id}`, {
                                          method: 'PATCH',
                                          body: JSON.stringify({ active: !v.active }),
                                        }, true);
                                        loadOverview();
                                      }}
                                      className="underline text-xs font-semibold text-[#A6864E]"
                                    >
                                      {v.active ? 'مفعّل (تعطيل)' : 'معطّل (تفعيل)'}
                                    </button>
                                  </td>
                                </tr>
                              ))
                            )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* 4. CATEGORIES & BRANDS */}
                {tab === 'categories' && (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div className="bg-[#FFFFFF] rounded-[14px] border border-[#171717]/10 p-5 space-y-4">
                      <h2 className="text-base font-bold">التصنيفات</h2>
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          await apiRequest('/api/admin/categories', {
                            method: 'POST',
                            body: JSON.stringify({ name: catName, description: catDesc }),
                          }, true);
                          setCatName('');
                          setCatDesc('');
                          await loadOverview();
                          await refreshBootstrap();
                        }}
                        className="flex flex-col gap-2"
                      >
                        <input
                          type="text"
                          required
                          placeholder="اسم التصنيف الجديد"
                          value={catName}
                          onChange={(e) => setCatName(e.target.value)}
                          className="px-3 py-2 text-xs bg-[#F7F4EF] border border-[#171717]/15 rounded-[10px]"
                        />
                        <div className="flex gap-2">
                          <input
                            type="text"
                            placeholder="وصف التصنيف"
                            value={catDesc}
                            onChange={(e) => setCatDesc(e.target.value)}
                            className="flex-1 px-3 py-2 text-xs bg-[#F7F4EF] border border-[#171717]/15 rounded-[10px]"
                          />
                          <button type="submit" className="px-4 py-2 rounded-[10px] bg-[#171717] text-[#FFFFFF] text-xs font-bold">
                            إضافة
                          </button>
                        </div>
                      </form>
                      <ul className="divide-y divide-[#171717]/8 text-xs">
                        {data.categories.map((c) => (
                          <li key={c.id} className="py-2.5 flex items-center justify-between gap-2">
                            <div>
                              <p className="font-bold">{c.name}</p>
                              <p className="text-[#777777]">{c.description}</p>
                            </div>
                            <button
                              type="button"
                              onClick={async () => {
                                await apiRequest(`/api/admin/categories/${c.id}`, {
                                  method: 'PATCH',
                                  body: JSON.stringify({ active: !c.active }),
                                }, true);
                                loadOverview();
                                refreshBootstrap();
                              }}
                              className="text-[#A6864E] font-semibold shrink-0"
                            >
                              {c.active ? 'مفعّل' : 'معطّل'}
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="bg-[#FFFFFF] rounded-[14px] border border-[#171717]/10 p-5 space-y-4">
                      <h2 className="text-base font-bold">العلامات التجارية</h2>
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          await apiRequest('/api/admin/brands', {
                            method: 'POST',
                            body: JSON.stringify({ name: brandName, origin: brandOrigin }),
                          }, true);
                          setBrandName('');
                          await loadOverview();
                          await refreshBootstrap();
                        }}
                        className="flex gap-2"
                      >
                        <input
                          type="text"
                          required
                          placeholder="اسم العلامة التجارية"
                          value={brandName}
                          onChange={(e) => setBrandName(e.target.value)}
                          className="flex-1 px-3 py-2 text-xs bg-[#F7F4EF] border border-[#171717]/15 rounded-[10px]"
                        />
                        <input
                          type="text"
                          placeholder="المنشأ"
                          value={brandOrigin}
                          onChange={(e) => setBrandOrigin(e.target.value)}
                          className="w-28 px-3 py-2 text-xs bg-[#F7F4EF] border border-[#171717]/15 rounded-[10px]"
                        />
                        <button type="submit" className="px-4 py-2 rounded-[10px] bg-[#171717] text-[#FFFFFF] text-xs font-bold">
                          إضافة
                        </button>
                      </form>
                      <ul className="divide-y divide-[#171717]/8 text-xs">
                        {data.brands.map((b) => (
                          <li key={b.id} className="py-2.5 flex items-center justify-between">
                            <span className="font-bold">{b.name}</span>
                            <span className="text-[#777777]">{b.origin}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}

                {/* 5. INVENTORY */}
                {tab === 'inventory' && (
                  <div className="space-y-6">
                    <form onSubmit={handleAdjustInventory} className="bg-[#FFFFFF] rounded-[14px] border border-[#171717]/10 p-5 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                      <div className="sm:col-span-2 space-y-1">
                        <label className="block text-xs font-semibold">الحجم المستهدف</label>
                        <select
                          required
                          value={invVariantId}
                          onChange={(e) => setInvVariantId(e.target.value)}
                          className="w-full px-3 py-2 text-xs bg-[#F7F4EF] border border-[#171717]/15 rounded-[10px]"
                        >
                          <option value="">اختر المنتج والحجم...</option>
                          {data.products.filter((p) => !p.archived).flatMap((p) =>
                            p.variants.map((v) => (
                              <option key={v.id} value={v.id}>
                                {p.name} — {v.sizeLabel} (المتاح: {v.stock})
                              </option>
                            ))
                          )}
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="block text-xs font-semibold">التعديل (+/-)</label>
                        <input
                          type="number"
                          required
                          value={invDelta}
                          onChange={(e) => setInvDelta(Number(e.target.value))}
                          className="w-full px-3 py-2 text-xs bg-[#F7F4EF] border border-[#171717]/15 rounded-[10px] tabular-nums"
                        />
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={invReason}
                          onChange={(e) => setInvReason(e.target.value)}
                          placeholder="السبب"
                          className="flex-1 px-3 py-2 text-xs bg-[#F7F4EF] border border-[#171717]/15 rounded-[10px]"
                        />
                        <button type="submit" className="px-4 py-2 rounded-[10px] bg-[#171717] text-[#FFFFFF] text-xs font-bold shrink-0">
                          تحديث
                        </button>
                      </div>
                    </form>

                    <div className="bg-[#FFFFFF] rounded-[14px] border border-[#171717]/10 overflow-x-auto">
                      <table className="w-full text-right text-xs">
                        <thead className="bg-[#F7F4EF] border-b border-[#171717]/10 text-[#777777]">
                          <tr>
                            <th className="p-3.5">التاريخ</th>
                            <th className="p-3.5">المنتج والحجم</th>
                            <th className="p-3.5">التغيير</th>
                            <th className="p-3.5">الرصيد الجديد</th>
                            <th className="p-3.5">السبب / المنفذ</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#171717]/8">
                          {data.inventoryMovements.map((m) => (
                            <tr key={m.id}>
                              <td className="p-3.5 tabular-nums text-[#777777]">{formatDateTimeAr(m.createdAt)}</td>
                              <td className="p-3.5 font-bold">{m.productName} ({m.sizeLabel})</td>
                              <td className={`p-3.5 font-bold tabular-nums ${m.change >= 0 ? 'text-[#25834B]' : 'text-[#C83C3C]'}`}>
                                {m.change >= 0 ? `+${m.change}` : m.change}
                              </td>
                              <td className="p-3.5 tabular-nums font-bold">{m.newStock}</td>
                              <td className="p-3.5 text-[#777777]">{m.reason} · {m.actor}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* 6. ORDERS MANAGEMENT */}
                {tab === 'orders' && (
                  <div className="space-y-5">
                    <div className="bg-[#FFFFFF] rounded-[14px] border border-[#171717]/10 overflow-x-auto">
                      <table className="w-full text-right text-xs">
                        <thead className="bg-[#F7F4EF] border-b border-[#171717]/10 text-[#777777]">
                          <tr>
                            <th className="p-3.5">رقم الطلب</th>
                            <th className="p-3.5">العميل والمنطقة</th>
                            <th className="p-3.5">الإجمالي</th>
                            <th className="p-3.5">حالة الدفع</th>
                            <th className="p-3.5">حالة الطلب</th>
                            <th className="p-3.5">إدارة</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#171717]/8">
                          {data.orders.length === 0 ? (
                            <tr>
                              <td colSpan={6} className="p-8 text-center text-[#777777]">
                                لا توجد طلبات حتى الآن.
                              </td>
                            </tr>
                          ) : (
                            data.orders.map((o) => (
                              <tr key={o.id} className="hover:bg-[#F7F4EF]/50">
                                <td className="p-3.5 font-bold tabular-nums">{o.orderNumber}</td>
                                <td className="p-3.5">
                                  <span className="font-semibold block">{o.customer.fullName}</span>
                                  <span className="text-[#777777]">{o.customer.regionName} · {o.customer.phone}</span>
                                </td>
                                <td className="p-3.5 font-bold tabular-nums">{formatPrice(o.total, o.currency)}</td>
                                <td className="p-3.5">
                                  <StatusLabel label={PAYMENT_STATUS_META[o.paymentStatus].label} tone={PAYMENT_STATUS_META[o.paymentStatus].tone} />
                                </td>
                                <td className="p-3.5">
                                  <StatusLabel label={ORDER_STATUS_META[o.orderStatus].label} tone={ORDER_STATUS_META[o.orderStatus].tone} />
                                </td>
                                <td className="p-3.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSelectedOrder(o);
                                      setOrderStatusDraft(o.orderStatus);
                                      setShipmentDraft(o.shipmentNumber || '');
                                      setCarrierDraft(o.carrierName || '');
                                      setOrderNoteDraft('');
                                    }}
                                    className="px-3 py-1.5 rounded-[10px] bg-[#171717] text-[#FFFFFF] font-semibold inline-flex items-center gap-1"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                    <span>تفاصيل</span>
                                  </button>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>

                    {selectedOrder && (
                      <div className="bg-[#FFFFFF] rounded-[14px] border border-[#C5A46D] p-6 space-y-5">
                        <div className="flex items-center justify-between border-b border-[#171717]/10 pb-3">
                          <h2 className="text-base font-bold tabular-nums">إدارة الطلب {selectedOrder.orderNumber}</h2>
                          <button type="button" onClick={() => setSelectedOrder(null)} className="text-xs text-[#777777]">
                            إغلاق
                          </button>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                          <div className="bg-[#F7F4EF] rounded-[12px] p-4 space-y-1">
                            <p className="font-bold">بيانات العميل المحفوظة</p>
                            <p>{selectedOrder.customer.fullName} — {selectedOrder.customer.phone}</p>
                            <p>{selectedOrder.customer.regionName} / {selectedOrder.customer.cityOrArea}</p>
                            <p>{selectedOrder.customer.addressDetails}</p>
                          </div>
                          <div className="bg-[#F7F4EF] rounded-[12px] p-4 space-y-1">
                            <p className="font-bold">العناصر والأسعار وقت الطلب</p>
                            {selectedOrder.items.map((item) => (
                              <p key={item.id} className="tabular-nums">
                                {item.productName} ({item.sizeLabel}) × {item.quantity} = {formatPrice(item.lineTotal, selectedOrder.currency)}
                              </p>
                            ))}
                            <p className="font-bold pt-1 tabular-nums">
                              التوصيل: {formatPrice(selectedOrder.shippingFee, selectedOrder.currency)} · الإجمالي: {formatPrice(selectedOrder.total, selectedOrder.currency)}
                            </p>
                          </div>
                        </div>

                        <form onSubmit={handleOrderUpdate} className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                          <div className="space-y-1">
                            <label className="block text-xs font-semibold">تحديث حالة الطلب</label>
                            <select
                              value={orderStatusDraft}
                              onChange={(e) => setOrderStatusDraft(e.target.value as OrderStatus)}
                              className="w-full px-3 py-2 text-xs bg-[#F7F4EF] border border-[#171717]/15 rounded-[10px]"
                            >
                              {Object.entries(ORDER_STATUS_META).map(([k, v]) => (
                                <option key={k} value={k}>{v.label}</option>
                              ))}
                            </select>
                          </div>
                          <div className="space-y-1">
                            <label className="block text-xs font-semibold">شركة التوصيل (يدوي)</label>
                            <input
                              type="text"
                              value={carrierDraft}
                              onChange={(e) => setCarrierDraft(e.target.value)}
                              className="w-full px-3 py-2 text-xs bg-[#F7F4EF] border border-[#171717]/15 rounded-[10px]"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="block text-xs font-semibold">رقم الشحنة</label>
                            <input
                              type="text"
                              value={shipmentDraft}
                              onChange={(e) => setShipmentDraft(e.target.value)}
                              className="w-full px-3 py-2 text-xs bg-[#F7F4EF] border border-[#171717]/15 rounded-[10px] tabular-nums"
                            />
                          </div>
                          <button type="submit" className="py-2 px-4 rounded-[10px] bg-[#171717] text-[#FFFFFF] text-xs font-bold">
                            حفظ التحديث
                          </button>
                        </form>
                      </div>
                    )}
                  </div>
                )}

                {/* 7. PAYMENT PROOFS REVIEW */}
                {tab === 'proofs' && (
                  <div className="space-y-5">
                    {data.paymentSubmissions.length === 0 ? (
                      <div className="bg-[#FFFFFF] rounded-[14px] border border-[#171717]/10 p-10 text-center text-sm text-[#777777]">
                        لا توجد إثباتات تحويل مرفوعة للمراجعة حالياً.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                        {data.paymentSubmissions.map((sub) => (
                          <div key={sub.id} className="bg-[#FFFFFF] rounded-[14px] border border-[#171717]/10 p-5 space-y-4">
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <p className="text-sm font-bold tabular-nums">طلب {sub.orderNumber}</p>
                                <p className="text-xs text-[#777777]">{sub.paymentMethodName}</p>
                                {sub.transferReference && (
                                  <p className="text-xs text-[#171717] mt-1 tabular-nums">مرجع التحويل: {sub.transferReference}</p>
                                )}
                              </div>
                              <StatusLabel
                                label={
                                  sub.status === 'approved'
                                    ? 'معتمد'
                                    : sub.status === 'rejected'
                                      ? 'مرفوض'
                                      : 'بانتظار المراجعة'
                                }
                                tone={sub.status === 'approved' ? 'success' : sub.status === 'rejected' ? 'error' : 'gold'}
                              />
                            </div>

                            <div className="rounded-[10px] overflow-hidden bg-[#F7F4EF] border border-[#171717]/10 max-h-60 flex items-center justify-center">
                              <img
                                src={`${sub.receiptImageUrl}?adminToken=${encodeURIComponent(adminToken)}`}
                                alt={`إثبات تحويل ${sub.orderNumber}`}
                                className="max-h-60 object-contain"
                              />
                            </div>

                            {sub.status === 'awaiting_review' ? (
                              <div className="space-y-2 pt-2 border-t border-[#171717]/10">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setReviewSubmission(sub);
                                    setReviewNoteDraft('');
                                  }}
                                  className="w-full py-2.5 rounded-[10px] bg-[#171717] text-[#FFFFFF] text-xs font-bold hover:bg-[#C5A46D] hover:text-[#171717]"
                                >
                                  مراجعة واعتماد أو رفض الإثبات
                                </button>
                              </div>
                            ) : (
                              <p className="text-xs text-[#777777]">
                                تمت المراجعة بواسطة {sub.reviewedBy} {sub.reviewNote ? `— ${sub.reviewNote}` : ''}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {reviewSubmission && (
                      <div className="fixed inset-0 z-50 bg-[#171717]/60 flex items-center justify-center p-4" role="dialog" aria-modal="true">
                        <div className="bg-[#FFFFFF] rounded-[16px] max-w-lg w-full p-6 space-y-4">
                          <div className="flex items-center justify-between">
                            <h2 className="text-base font-bold tabular-nums">مراجعة إثبات الطلب {reviewSubmission.orderNumber}</h2>
                            <button type="button" onClick={() => setReviewSubmission(null)}><X className="w-5 h-5" /></button>
                          </div>
                          <img
                            src={`${reviewSubmission.receiptImageUrl}?adminToken=${encodeURIComponent(adminToken)}`}
                            alt="معاينة الإيصال"
                            className="w-full max-h-72 object-contain rounded-[10px] bg-[#F7F4EF]"
                          />
                          <textarea
                            rows={2}
                            value={reviewNoteDraft}
                            onChange={(e) => setReviewNoteDraft(e.target.value)}
                            placeholder="ملاحظة المراجعة (مطلوبة عند الرفض)"
                            className="w-full px-3 py-2 text-xs bg-[#F7F4EF] border border-[#171717]/15 rounded-[10px]"
                          />
                          <div className="grid grid-cols-2 gap-3">
                            <button
                              type="button"
                              onClick={() => handleReviewProof('approved')}
                              className="py-2.5 rounded-[10px] bg-[#25834B] text-[#FFFFFF] text-xs font-bold inline-flex items-center justify-center gap-1.5"
                            >
                              <Check className="w-4 h-4" />
                              <span>اعتماد الدفع</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleReviewProof('rejected')}
                              className="py-2.5 rounded-[10px] bg-[#C83C3C] text-[#FFFFFF] text-xs font-bold inline-flex items-center justify-center gap-1.5"
                            >
                              <X className="w-4 h-4" />
                              <span>رفض الإثبات</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* 8. PAYMENT METHODS (Owner Only) */}
                {tab === 'payment_methods' && isOwner && (
                  <div className="space-y-6">
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        await apiRequest('/api/admin/payment-methods', { method: 'POST', body: JSON.stringify(pmForm) }, true);
                        setPmForm({ name: '', type: 'wallet', accountName: '', accountNumber: '', instructions: '' });
                        showToast('تمت إضافة وسيلة الدفع.', 'success');
                        await loadOverview();
                        await refreshBootstrap();
                      }}
                      className="bg-[#FFFFFF] rounded-[14px] border border-[#171717]/10 p-5 space-y-3"
                    >
                      <h2 className="text-base font-bold">إضافة وسيلة دفع مسبق جديدة</h2>
                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                        <input
                          type="text"
                          required
                          placeholder="اسم الوسيلة"
                          value={pmForm.name}
                          onChange={(e) => setPmForm({ ...pmForm, name: e.target.value })}
                          className="px-3 py-2 text-xs bg-[#F7F4EF] border border-[#171717]/15 rounded-[10px]"
                        />
                        <select
                          value={pmForm.type}
                          onChange={(e) => setPmForm({ ...pmForm, type: e.target.value as 'wallet' | 'exchange' | 'bank' })}
                          className="px-3 py-2 text-xs bg-[#F7F4EF] border border-[#171717]/15 rounded-[10px]"
                        >
                          <option value="wallet">محفظة إلكترونية</option>
                          <option value="exchange">شركة صرافة</option>
                          <option value="bank">حساب بنكي</option>
                        </select>
                        <input
                          type="text"
                          required
                          placeholder="اسم الحساب / المستلم"
                          value={pmForm.accountName}
                          onChange={(e) => setPmForm({ ...pmForm, accountName: e.target.value })}
                          className="px-3 py-2 text-xs bg-[#F7F4EF] border border-[#171717]/15 rounded-[10px]"
                        />
                        <input
                          type="text"
                          required
                          placeholder="رقم الحساب / المحفظة"
                          value={pmForm.accountNumber}
                          onChange={(e) => setPmForm({ ...pmForm, accountNumber: e.target.value })}
                          className="px-3 py-2 text-xs bg-[#F7F4EF] border border-[#171717]/15 rounded-[10px] tabular-nums"
                        />
                      </div>
                      <div className="flex gap-3">
                        <input
                          type="text"
                          placeholder="تعليمات التحويل للعميل"
                          value={pmForm.instructions}
                          onChange={(e) => setPmForm({ ...pmForm, instructions: e.target.value })}
                          className="flex-1 px-3 py-2 text-xs bg-[#F7F4EF] border border-[#171717]/15 rounded-[10px]"
                        />
                        <button type="submit" className="px-5 py-2 rounded-[10px] bg-[#171717] text-[#FFFFFF] text-xs font-bold">
                          إضافة الوسيلة
                        </button>
                      </div>
                    </form>

                    <div className="space-y-3">
                      {data.paymentMethods.map((pm) => (
                        <div key={pm.id} className="bg-[#FFFFFF] rounded-[14px] border border-[#171717]/10 p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
                          <div>
                            <p className="font-bold text-sm">{pm.name}</p>
                            <p className="text-[#777777]">{pm.accountName} · <span className="tabular-nums">{pm.accountNumber}</span></p>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={async () => {
                                await apiRequest(`/api/admin/payment-methods/${pm.id}`, {
                                  method: 'PATCH',
                                  body: JSON.stringify({ active: !pm.active }),
                                }, true);
                                loadOverview();
                                refreshBootstrap();
                              }}
                              className="px-3 py-1.5 rounded-[10px] border border-[#171717]/15 font-semibold"
                            >
                              {pm.active ? 'مفعّلة (تعطيل)' : 'معطّلة (تفعيل)'}
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await apiRequest(`/api/admin/payment-methods/${pm.id}`, { method: 'DELETE' }, true);
                                loadOverview();
                                refreshBootstrap();
                              }}
                              className="p-2 text-[#C83C3C]"
                              aria-label="حذف"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 9. SHIPPING REGIONS & RATES */}
                {tab === 'shipping' && (
                  <div className="space-y-6">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          await apiRequest('/api/admin/shipping/regions', { method: 'POST', body: JSON.stringify({ name: regionName }) }, true);
                          setRegionName('');
                          loadOverview();
                          refreshBootstrap();
                        }}
                        className="bg-[#FFFFFF] rounded-[14px] border border-[#171717]/10 p-5 space-y-3"
                      >
                        <h2 className="text-base font-bold">إضافة محافظة</h2>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            required
                            placeholder="اسم المحافظة"
                            value={regionName}
                            onChange={(e) => setRegionName(e.target.value)}
                            className="flex-1 px-3 py-2 text-xs bg-[#F7F4EF] border border-[#171717]/15 rounded-[10px]"
                          />
                          <button type="submit" className="px-4 py-2 rounded-[10px] bg-[#171717] text-[#FFFFFF] text-xs font-bold">
                            إضافة
                          </button>
                        </div>
                        <ul className="divide-y divide-[#171717]/8 text-xs pt-2">
                          {data.shippingRegions.map((r) => (
                            <li key={r.id} className="py-2 flex items-center justify-between">
                              <span className="font-semibold">{r.name}</span>
                              <button
                                type="button"
                                onClick={async () => {
                                  await apiRequest(`/api/admin/shipping/regions/${r.id}`, {
                                    method: 'PATCH',
                                    body: JSON.stringify({ active: !r.active }),
                                  }, true);
                                  loadOverview();
                                  refreshBootstrap();
                                }}
                                className="text-[#A6864E] font-semibold"
                              >
                                {r.active ? 'مفعّل' : 'موقوف'}
                              </button>
                            </li>
                          ))}
                        </ul>
                      </form>

                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          await apiRequest('/api/admin/shipping/rates', { method: 'POST', body: JSON.stringify(rateForm) }, true);
                          setRateForm((r) => ({ ...r, cityOrArea: '' }));
                          loadOverview();
                          refreshBootstrap();
                        }}
                        className="bg-[#FFFFFF] rounded-[14px] border border-[#171717]/10 p-5 space-y-3"
                      >
                        <h2 className="text-base font-bold">إضافة منطقة ورسوم توصيل</h2>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <select
                            value={rateForm.regionId}
                            onChange={(e) => setRateForm({ ...rateForm, regionId: e.target.value })}
                            className="px-3 py-2 text-xs bg-[#F7F4EF] border border-[#171717]/15 rounded-[10px]"
                          >
                            {data.shippingRegions.map((r) => (
                              <option key={r.id} value={r.id}>{r.name}</option>
                            ))}
                          </select>
                          <input
                            type="text"
                            required
                            placeholder="المدينة أو المنطقة"
                            value={rateForm.cityOrArea}
                            onChange={(e) => setRateForm({ ...rateForm, cityOrArea: e.target.value })}
                            className="px-3 py-2 text-xs bg-[#F7F4EF] border border-[#171717]/15 rounded-[10px]"
                          />
                          <input
                            type="number"
                            required
                            placeholder="الرسوم (YER)"
                            value={rateForm.feeYER}
                            onChange={(e) => setRateForm({ ...rateForm, feeYER: Number(e.target.value) })}
                            className="px-3 py-2 text-xs bg-[#F7F4EF] border border-[#171717]/15 rounded-[10px] tabular-nums"
                          />
                          <input
                            type="number"
                            required
                            placeholder="الرسوم (SAR)"
                            value={rateForm.feeSAR}
                            onChange={(e) => setRateForm({ ...rateForm, feeSAR: Number(e.target.value) })}
                            className="px-3 py-2 text-xs bg-[#F7F4EF] border border-[#171717]/15 rounded-[10px] tabular-nums"
                          />
                        </div>
                        <button type="submit" className="px-4 py-2 rounded-[10px] bg-[#171717] text-[#FFFFFF] text-xs font-bold">
                          إضافة رسوم المنطقة
                        </button>
                      </form>
                    </div>

                    <div className="bg-[#FFFFFF] rounded-[14px] border border-[#171717]/10 overflow-x-auto">
                      <table className="w-full text-right text-xs">
                        <thead className="bg-[#F7F4EF] border-b border-[#171717]/10 text-[#777777]">
                          <tr>
                            <th className="p-3.5">المحافظة</th>
                            <th className="p-3.5">المدينة / المنطقة</th>
                            <th className="p-3.5">الرسوم (ر.ي)</th>
                            <th className="p-3.5">الرسوم (ر.س)</th>
                            <th className="p-3.5">الحالة</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#171717]/8">
                          {data.shippingRates.map((rate) => (
                            <tr key={rate.id}>
                              <td className="p-3.5 font-bold">{data.shippingRegions.find((r) => r.id === rate.regionId)?.name}</td>
                              <td className="p-3.5">{rate.cityOrArea}</td>
                              <td className="p-3.5 tabular-nums">{formatPrice(rate.feeYER, 'YER')}</td>
                              <td className="p-3.5 tabular-nums">{formatPrice(rate.feeSAR, 'SAR')}</td>
                              <td className="p-3.5">
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await apiRequest(`/api/admin/shipping/rates/${rate.id}`, {
                                      method: 'PATCH',
                                      body: JSON.stringify({ active: !rate.active }),
                                    }, true);
                                    loadOverview();
                                    refreshBootstrap();
                                  }}
                                  className="text-[#A6864E] font-semibold"
                                >
                                  {rate.active ? 'مفعّل' : 'موقوف'}
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* 10. CURRENCY SETTINGS (Owner Only) */}
                {tab === 'currencies' && isOwner && currDraft && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      await apiRequest('/api/admin/currencies', { method: 'PATCH', body: JSON.stringify(currDraft) }, true);
                      showToast('تم حفظ إعدادات العملات وسعر الصرف.', 'success');
                      await loadOverview();
                      await refreshBootstrap();
                    }}
                    className="bg-[#FFFFFF] rounded-[14px] border border-[#171717]/10 p-6 max-w-2xl space-y-5"
                  >
                    <h2 className="text-base font-bold">إعدادات العملتين (الريال اليمني والسعودي)</h2>
                    <div className="space-y-3 text-xs">
                      <label className="block font-semibold">آلية تسعير العملتين</label>
                      <select
                        value={currDraft.pricingMode}
                        onChange={(e) => setCurrDraft({ ...currDraft, pricingMode: e.target.value as 'independent' | 'exchange_rate' })}
                        className="w-full px-3 py-2.5 bg-[#F7F4EF] border border-[#171717]/15 rounded-[10px]"
                      >
                        <option value="independent">أسعار مستقلة لكل عملة في كل حجم</option>
                        <option value="exchange_rate">احتساب الريال السعودي تلقائياً من سعر الصرف</option>
                      </select>

                      <div className="space-y-1">
                        <label className="block font-semibold">سعر صرف 1 ريال سعودي مقابل الريال اليمني (SAR → YER)</label>
                        <input
                          type="number"
                          min={1}
                          value={currDraft.sarToYerRate}
                          onChange={(e) => setCurrDraft({ ...currDraft, sarToYerRate: Number(e.target.value) })}
                          className="w-full px-3 py-2.5 bg-[#F7F4EF] border border-[#171717]/15 rounded-[10px] tabular-nums"
                        />
                      </div>

                      <div className="flex gap-6 pt-2">
                        <label className="inline-flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={currDraft.yerEnabled}
                            onChange={(e) => setCurrDraft({ ...currDraft, yerEnabled: e.target.checked })}
                          />
                          <span>تفعيل الريال اليمني (YER)</span>
                        </label>
                        <label className="inline-flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={currDraft.sarEnabled}
                            onChange={(e) => setCurrDraft({ ...currDraft, sarEnabled: e.target.checked })}
                          />
                          <span>تفعيل الريال السعودي (SAR)</span>
                        </label>
                      </div>
                    </div>
                    <button type="submit" className="px-6 py-2.5 rounded-[10px] bg-[#171717] text-[#FFFFFF] text-xs font-bold">
                      حفظ إعدادات العملات
                    </button>
                  </form>
                )}

                {/* 11. STORE SETTINGS & ROLES (Owner Only) */}
                {tab === 'settings' && isOwner && settingsDraft && (
                  <div className="space-y-6">
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        await apiRequest('/api/admin/settings', { method: 'PATCH', body: JSON.stringify(settingsDraft) }, true);
                        showToast('تم حفظ إعدادات المتجر.', 'success');
                        await loadOverview();
                        await refreshBootstrap();
                      }}
                      className="bg-[#FFFFFF] rounded-[14px] border border-[#171717]/10 p-6 space-y-4"
                    >
                      <h2 className="text-base font-bold">إعدادات المتجر الأساسية</h2>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                        <input
                          type="text"
                          value={settingsDraft.storeName}
                          onChange={(e) => setSettingsDraft({ ...settingsDraft, storeName: e.target.value })}
                          placeholder="اسم المتجر"
                          className="px-3 py-2.5 bg-[#F7F4EF] border border-[#171717]/15 rounded-[10px]"
                        />
                        <input
                          type="text"
                          value={settingsDraft.phone}
                          onChange={(e) => setSettingsDraft({ ...settingsDraft, phone: e.target.value })}
                          placeholder="رقم الهاتف"
                          className="px-3 py-2.5 bg-[#F7F4EF] border border-[#171717]/15 rounded-[10px] tabular-nums"
                        />
                        <input
                          type="text"
                          value={settingsDraft.address}
                          onChange={(e) => setSettingsDraft({ ...settingsDraft, address: e.target.value })}
                          placeholder="العنوان"
                          className="px-3 py-2.5 bg-[#F7F4EF] border border-[#171717]/15 rounded-[10px]"
                        />
                        <input
                          type="text"
                          value={settingsDraft.announcementText}
                          onChange={(e) => setSettingsDraft({ ...settingsDraft, announcementText: e.target.value })}
                          placeholder="نص شريط المعلومات العلوي"
                          className="px-3 py-2.5 bg-[#F7F4EF] border border-[#171717]/15 rounded-[10px]"
                        />
                      </div>
                      <button type="submit" className="px-6 py-2.5 rounded-[10px] bg-[#171717] text-[#FFFFFF] text-xs font-bold">
                        حفظ الإعدادات
                      </button>
                    </form>

                    <div className="bg-[#FFFFFF] rounded-[14px] border border-[#171717]/10 p-6 space-y-4">
                      <h2 className="text-base font-bold">إدارة المستخدمين والصلاحيات (Owner / Manager)</h2>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                        {data.roles.map((r) => (
                          <div key={r.id} className="p-4 rounded-[12px] bg-[#F7F4EF] space-y-1.5">
                            <p className="font-bold text-sm">{r.nameAr}</p>
                            <p className="text-[#777777]">{r.descriptionAr}</p>
                            <ul className="list-disc list-inside text-[#171717] pt-1 space-y-0.5">
                              {r.permissions.map((perm) => <li key={perm}>{perm}</li>)}
                            </ul>
                          </div>
                        ))}
                      </div>

                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          await apiRequest('/api/admin/users', { method: 'POST', body: JSON.stringify(newUserForm) }, true);
                          setNewUserForm({ name: '', email: '', password: '', role: 'manager' });
                          showToast('تمت إضافة المستخدم الإداري.', 'success');
                          loadOverview();
                        }}
                        className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2"
                      >
                        <input
                          type="text"
                          required
                          placeholder="الاسم"
                          value={newUserForm.name}
                          onChange={(e) => setNewUserForm({ ...newUserForm, name: e.target.value })}
                          className="px-3 py-2 text-xs bg-[#F7F4EF] border border-[#171717]/15 rounded-[10px]"
                        />
                        <input
                          type="email"
                          required
                          placeholder="البريد الإلكتروني"
                          value={newUserForm.email}
                          onChange={(e) => setNewUserForm({ ...newUserForm, email: e.target.value })}
                          className="px-3 py-2 text-xs bg-[#F7F4EF] border border-[#171717]/15 rounded-[10px]"
                        />
                        <input
                          type="password"
                          required
                          minLength={8}
                          placeholder="كلمة مرور (8+ أحرف)"
                          value={newUserForm.password}
                          onChange={(e) => setNewUserForm({ ...newUserForm, password: e.target.value })}
                          className="px-3 py-2 text-xs bg-[#F7F4EF] border border-[#171717]/15 rounded-[10px]"
                        />
                        <button type="submit" className="px-4 py-2 rounded-[10px] bg-[#171717] text-[#FFFFFF] text-xs font-bold">
                          إضافة مدير
                        </button>
                      </form>
                    </div>
                  </div>
                )}
              </>
            )
          )}
        </main>
      </div>
    </div>
  );
}
