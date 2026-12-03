import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type {
  AdminDashboardStats,
  AdminRole,
  AdminUser,
  Brand,
  CartItem,
  Category,
  CurrencyCode,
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
} from '../src/types/store.ts';

export interface StoredAdminCredential {
  email: string;
  name: string;
  role: AdminRole;
  passwordHash: string; // salt:hash via scrypt
  createdAt: string;
}

export interface StoreDatabase {
  settings: StoreSettings;
  currencies: CurrencySettings;
  categories: Category[];
  brands: Brand[];
  products: Product[];
  inventoryMovements: InventoryMovement[];
  paymentMethods: PaymentMethod[];
  shippingRegions: ShippingRegion[];
  shippingRates: ShippingRate[];
  carts: Record<string, CartItem[]>;
  orders: Order[];
  paymentSubmissions: PaymentSubmission[];
  roles: RoleDefinition[];
  adminCredentials: StoredAdminCredential[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'store.json');
export const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');

function ensureDirs(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

function createInitialData(): StoreDatabase {
  const now = new Date().toISOString();

  return {
    settings: {
      storeName: 'دار سبأ للعطور',
      storeTagline: 'فخامة العود والعنبر الملكي — أصالة يمنية مختارة',
      announcementText: 'شحن منظم إلى المحافظات اليمنية · الدفع المسبق عبر التحويل البنكي والمحافظ المعتمدة',
      phone: '+967 770 000 120',
      whatsapp: '+967 770 000 120',
      email: 'concierge@darsaba-perfumes.example',
      address: 'صنعاء — شارع حدة، المركز التجاري الملكي',
      workingHours: 'السبت إلى الخميس: 9:00 صباحاً – 9:00 مساءً',
      returnPolicyNote:
        'تُراجع طلبات الاسترجاع والاستبدال للعبوات غير المفتوحة خلال 3 أيام من الاستلام وفق سياسة المتجر المعتمدة.',
    },
    currencies: {
      defaultCurrency: 'YER',
      pricingMode: 'independent',
      sarToYerRate: 142,
      yerEnabled: true,
      sarEnabled: true,
    },
    categories: [
      {
        id: 'cat-oud',
        name: 'عطور العود الملكي',
        slug: 'royal-oud',
        description: 'توليفات عميقة من دهن العود المعتق والأخشاب الشرقية الفاخرة.',
        image: '/src/assets/images/category_incense_oud_1796290643819.jpg',
        sortOrder: 1,
        active: true,
      },
      {
        id: 'cat-amber',
        name: 'العنبر والزعفران',
        slug: 'amber-saffron',
        description: 'عبق العنبر الدافئ الممزوج بخيوط الزعفران واللبان اليمني.',
        image: '/src/assets/images/perfume_golden_saffron_1796290642231.jpg',
        sortOrder: 2,
        active: true,
      },
      {
        id: 'cat-musk',
        name: 'المسك والزهور البيضاء',
        slug: 'musk-florals',
        description: 'نفحات ناعمة من المسك الصافي والياسمين وخشب الصندل.',
        image: '/src/assets/images/perfume_ivory_musk_1796290643488.jpg',
        sortOrder: 3,
        active: true,
      },
      {
        id: 'cat-bakhoor',
        name: 'البخور واللبان الحضرمي',
        slug: 'incense-frankincense',
        description: 'مختارات من اللبان السقطري والعود المحسّن للمناسبات.',
        image: '/src/assets/images/perfume_obsidian_amber_1796290642534.jpg',
        sortOrder: 4,
        active: true,
      },
    ],
    brands: [
      { id: 'brand-saba', name: 'دار سبأ الخاصة', slug: 'dar-saba', origin: 'اليمن', active: true },
      { id: 'brand-hadramout', name: 'تراث حضرموت', slug: 'hadramout-heritage', origin: 'حضرموت', active: true },
      { id: 'brand-marib', name: 'إكسير مأرب', slug: 'marib-elixir', origin: 'اليمن', active: true },
    ],
    products: [
      {
        id: 'prod-1',
        name: 'عود السلاطين المعتق',
        slug: 'oud-al-salateen',
        categoryId: 'cat-oud',
        brandId: 'brand-saba',
        shortDescription: 'توليفة ملكية مركزة من دهن العود الهندي واللبان السقطري والعنبر الأسود.',
        description:
          'عطر يجسد الفخامة العربية الهادئة، يفتتح برائحة اللبان الذهبي والزعفران، ثم يستقر في قلب غني بخشب العود المعتق والورد الطائفي على قاعدة دافئة من العنبر الأسود والمسك.',
        concentration: 'Extrait de Parfum',
        notes: {
          top: 'اللبان السقطري، الزعفران الملكي، الهيل',
          heart: 'عود كمبودي معتق، الورد الطائفي',
          base: 'العنبر الأسود، المسك الصافي، خشب الصندل',
        },
        rating: 4.9,
        reviewCount: 28,
        isFeatured: true,
        isOffer: false,
        active: true,
        archived: false,
        images: [
          {
            id: 'img-1a',
            url: '/src/assets/images/hero_royal_oud_1796290643542.jpg',
            alt: 'زجاجة عود السلاطين المعتق الفاخرة',
            isPrimary: true,
            sortOrder: 1,
          },
          {
            id: 'img-1b',
            url: '/src/assets/images/perfume_obsidian_amber_1796290642534.jpg',
            alt: 'تفاصيل زجاجة عود السلاطين على الرخام',
            isPrimary: false,
            sortOrder: 2,
          },
        ],
        variants: [
          { id: 'var-1-50', productId: 'prod-1', sizeLabel: '50 مل', sku: 'SBA-OUD-50', priceYER: 24500, priceSAR: 175, stock: 14, active: true },
          { id: 'var-1-100', productId: 'prod-1', sizeLabel: '100 مل', sku: 'SBA-OUD-100', priceYER: 41000, priceSAR: 290, stock: 8, active: true },
        ],
        createdAt: now,
      },
      {
        id: 'prod-2',
        name: 'زعفران مأرب الذهبي',
        slug: 'marib-golden-saffron',
        categoryId: 'cat-amber',
        brandId: 'brand-marib',
        shortDescription: 'إصدار دافئ يجمع خيوط الزعفران الأحمر مع العنبر الذهبي والفانيليا.',
        description:
          'عطر نهاري ومسائي متوازن يبرز دفء التوابل الفاخرة مع إشراقة البرغموت، ويترك أثراً مخملياً يدوم لساعات طويلة.',
        concentration: 'Eau de Parfum',
        notes: {
          top: 'الزعفران، البرغموت، الفلفل الوردي',
          heart: 'العنبر الذهبي، الياسمين العربي',
          base: 'خشب الأرز، المسك الدافئ، الفانيليا',
        },
        rating: 4.8,
        reviewCount: 19,
        isFeatured: true,
        isOffer: true,
        offerLabel: 'عرض الإصدار الذهبي',
        active: true,
        archived: false,
        images: [
          {
            id: 'img-2a',
            url: '/src/assets/images/perfume_golden_saffron_1796290642231.jpg',
            alt: 'زجاجة عطر زعفران مأرب الذهبي',
            isPrimary: true,
            sortOrder: 1,
          },
          {
            id: 'img-2b',
            url: '/src/assets/images/category_incense_oud_1796290643819.jpg',
            alt: 'مكونات الزعفران واللبان',
            isPrimary: false,
            sortOrder: 2,
          },
        ],
        variants: [
          { id: 'var-2-30', productId: 'prod-2', sizeLabel: '30 مل', sku: 'MRB-SAF-30', priceYER: 14500, priceSAR: 105, stock: 22, active: true },
          { id: 'var-2-50', productId: 'prod-2', sizeLabel: '50 مل', sku: 'MRB-SAF-50', priceYER: 21500, priceSAR: 155, stock: 11, active: true },
          { id: 'var-2-100', productId: 'prod-2', sizeLabel: '100 مل', sku: 'MRB-SAF-100', priceYER: 34000, priceSAR: 245, stock: 6, active: true },
        ],
        createdAt: now,
      },
      {
        id: 'prod-3',
        name: 'مسك العاج الأبيض',
        slug: 'ivory-white-musk',
        categoryId: 'cat-musk',
        brandId: 'brand-saba',
        shortDescription: 'نقاء المسك الأبيض الممزوج بزهور البرتقال وخشب الصندل الهادئ.',
        description:
          'توليفة ناعمة مصممة للاستخدام اليومي والمناسبات الهادئة، تمنح حضوراً نظيفاً وراقياً بنفحات مسكية كريمية تدوم بثبات عالٍ.',
        concentration: 'Eau de Parfum',
        notes: {
          top: 'زهر البرتقال، الكمثرى البيضاء',
          heart: 'المسك الأبيض، السوسن، الورد الدمشقي',
          base: 'خشب الصندل، الكشمير، العنبر الأبيض',
        },
        rating: 4.7,
        reviewCount: 15,
        isFeatured: true,
        isOffer: false,
        active: true,
        archived: false,
        images: [
          {
            id: 'img-3a',
            url: '/src/assets/images/perfume_ivory_musk_1796290643488.jpg',
            alt: 'زجاجة مسك العاج الأبيض',
            isPrimary: true,
            sortOrder: 1,
          },
        ],
        variants: [
          { id: 'var-3-50', productId: 'prod-3', sizeLabel: '50 مل', sku: 'SBA-MSK-50', priceYER: 18500, priceSAR: 130, stock: 18, active: true },
          { id: 'var-3-100', productId: 'prod-3', sizeLabel: '100 مل', sku: 'SBA-MSK-100', priceYER: 29500, priceSAR: 210, stock: 9, active: true },
        ],
        createdAt: now,
      },
      {
        id: 'prod-4',
        name: 'عنبر شبوة الداكن',
        slug: 'shabwah-dark-amber',
        categoryId: 'cat-amber',
        brandId: 'brand-hadramout',
        shortDescription: 'عطر مسائي عميق بنفحات العنبر الدخاني والجلود الناعمة والمر اليمني.',
        description:
          'تحفة عطرية مستوحاة من طرق القوافل القديمة، تمزج راتنج المر والعنبر المعتق مع لمسة من التبغ الحلو وخشب الغاياك.',
        concentration: 'Extrait de Parfum',
        notes: {
          top: 'المر اليمني، القرفة، جوزة الطيب',
          heart: 'العنبر الداكن، الجلود الناعمة',
          base: 'خشب الغاياك، الباتشولي، اللابدانوم',
        },
        rating: 4.9,
        reviewCount: 12,
        isFeatured: true,
        isOffer: true,
        offerLabel: 'باقة الضيافة الخاصة',
        active: true,
        archived: false,
        images: [
          {
            id: 'img-4a',
            url: '/src/assets/images/perfume_obsidian_amber_1796290642534.jpg',
            alt: 'زجاجة عنبر شبوة الداكن',
            isPrimary: true,
            sortOrder: 1,
          },
          {
            id: 'img-4b',
            url: '/src/assets/images/hero_royal_oud_1796290643542.jpg',
            alt: 'عنبر شبوة في الإضاءة الداكنة',
            isPrimary: false,
            sortOrder: 2,
          },
        ],
        variants: [
          { id: 'var-4-50', productId: 'prod-4', sizeLabel: '50 مل', sku: 'HDR-AMB-50', priceYER: 26000, priceSAR: 185, stock: 10, active: true },
          { id: 'var-4-100', productId: 'prod-4', sizeLabel: '100 مل', sku: 'HDR-AMB-100', priceYER: 43500, priceSAR: 310, stock: 4, active: true },
        ],
        createdAt: now,
      },
      {
        id: 'prod-5',
        name: 'طقم اللبان والعود الحضرمي',
        slug: 'hadramout-frankincense-oud',
        categoryId: 'cat-bakhoor',
        brandId: 'brand-hadramout',
        shortDescription: 'تشكيلة مختارة من رقائق العود الطبيعي واللبان السقطري النقي.',
        description:
          'مجموعة بخور فاخرة محضرة يدوياً لتعطير المجالس والمناسبات بعبق ثابت يجمع بين نقاء اللبان الحضرمي وعمق خشب العود.',
        concentration: 'بخور طبيعي معتق',
        notes: {
          top: 'اللبان الحضرمي الذهبي',
          heart: 'رقائق العود المشبع بماء الورد',
          base: 'دهن العنبر، المسك الأسود',
        },
        rating: 4.8,
        reviewCount: 22,
        isFeatured: false,
        isOffer: true,
        offerLabel: 'عرض المجالس',
        active: true,
        archived: false,
        images: [
          {
            id: 'img-5a',
            url: '/src/assets/images/category_incense_oud_1796290643819.jpg',
            alt: 'طقم اللبان والعود الحضرمي',
            isPrimary: true,
            sortOrder: 1,
          },
        ],
        variants: [
          { id: 'var-5-30g', productId: 'prod-5', sizeLabel: '30 جرام', sku: 'HDR-BKH-30', priceYER: 12000, priceSAR: 85, stock: 25, active: true },
          { id: 'var-5-60g', productId: 'prod-5', sizeLabel: '60 جرام', sku: 'HDR-BKH-60', priceYER: 22000, priceSAR: 155, stock: 12, active: true },
        ],
        createdAt: now,
      },
    ],
    inventoryMovements: [
      {
        id: 'mov-init-1',
        variantId: 'var-1-50',
        productId: 'prod-1',
        productName: 'عود السلاطين المعتق',
        sizeLabel: '50 مل',
        change: 14,
        previousStock: 0,
        newStock: 14,
        reason: 'رصيد افتتاحي أولي',
        actor: 'النظام',
        createdAt: now,
      },
    ],
    paymentMethods: [
      {
        id: 'pm-wallet',
        name: 'التحويل عبر المحفظة الإلكترونية المعتمدة',
        type: 'wallet',
        accountName: 'دار سبأ للعطور — حساب التاجر',
        accountNumber: 'يُضاف رقم المحفظة من لوحة التحكم',
        instructions: 'يرجى تحويل إجمالي الفاتورة بالعملة المختارة، ثم رفع صورة واضحة لإشعار التحويل متضمناً رقم المرجع.',
        requiresProof: true,
        active: true,
      },
      {
        id: 'pm-exchange',
        name: 'الحوالات المالية عبر شركات الصرافة المحلية',
        type: 'exchange',
        accountName: 'مؤسسة دار سبأ التجارية',
        accountNumber: 'يُحدد رقم الحساب أو المستلم من الإدارة',
        instructions: 'أرسل الحوالة باسم المستلم المعتمد، ثم أرفق صورة سند الصرافة في خطوة إثبات الدفع لمراجعتها.',
        requiresProof: true,
        active: true,
      },
    ],
    shippingRegions: [
      { id: 'reg-sanaa', name: 'أمانة العاصمة وصنعاء', active: true },
      { id: 'reg-aden', name: 'عدن', active: true },
      { id: 'reg-taiz', name: 'تعز', active: true },
      { id: 'reg-hadramout', name: 'حضرموت (المكلا وسيئون)', active: true },
      { id: 'reg-ibb', name: 'إب', active: true },
      { id: 'reg-hodeidah', name: 'الحديدة', active: true },
    ],
    shippingRates: [
      { id: 'rate-sanaa-center', regionId: 'reg-sanaa', cityOrArea: 'مركز المدينة (حدة، التحرير، السبعين)', feeYER: 1500, feeSAR: 11, estimatedDays: '1–2 يوم عمل', active: true },
      { id: 'rate-sanaa-outer', regionId: 'reg-sanaa', cityOrArea: 'أطراف صنعاء والمناطق المحيطة', feeYER: 2500, feeSAR: 18, estimatedDays: '2–3 أيام عمل', active: true },
      { id: 'rate-aden-center', regionId: 'reg-aden', cityOrArea: 'كريتر، المعلا، المنصورة، خور مكسر', feeYER: 3000, feeSAR: 22, estimatedDays: '2–4 أيام عمل', active: true },
      { id: 'rate-taiz-city', regionId: 'reg-taiz', cityOrArea: 'مدينة تعز والمناطق المخدومة', feeYER: 3000, feeSAR: 22, estimatedDays: '2–4 أيام عمل', active: true },
      { id: 'rate-hadramout-mukalla', regionId: 'reg-hadramout', cityOrArea: 'المكلا', feeYER: 3500, feeSAR: 25, estimatedDays: '3–5 أيام عمل', active: true },
      { id: 'rate-hadramout-seiyun', regionId: 'reg-hadramout', cityOrArea: 'سيئون وتريم', feeYER: 4000, feeSAR: 28, estimatedDays: '3–5 أيام عمل', active: true },
      { id: 'rate-ibb-city', regionId: 'reg-ibb', cityOrArea: 'مدينة إب', feeYER: 2500, feeSAR: 18, estimatedDays: '2–3 أيام عمل', active: true },
      { id: 'rate-hodeidah-city', regionId: 'reg-hodeidah', cityOrArea: 'مدينة الحديدة', feeYER: 3000, feeSAR: 22, estimatedDays: '2–4 أيام عمل', active: true },
    ],
    carts: {},
    orders: [],
    paymentSubmissions: [],
    roles: [
      {
        id: 'owner',
        nameAr: 'صاحب المتجر (Owner)',
        descriptionAr: 'يمتلك كافة الصلاحيات الحساسة وإدارة المستخدمين ووسائل الدفع والعملات واعتماد التحويلات.',
        permissions: [
          'إدارة المستخدمين والصلاحيات',
          'إدارة إعدادات المتجر والعملات',
          'إدارة وسائل الدفع',
          'مراجعة واعتماد إثباتات الدفع',
          'إدارة المنتجات والأحجام والمخزون',
          'إدارة الطلبات ومناطق التوصيل',
        ],
      },
      {
        id: 'manager',
        nameAr: 'المدير (Manager)',
        descriptionAr: 'يدير المنتجات والطلبات والمخزون ويتابع عمليات الدفع دون الصلاحيات الحساسة ما لم تُمنح له.',
        permissions: [
          'إدارة المنتجات والأحجام',
          'متابعة المخزون وتحديثه',
          'إدارة الطلبات وتحديث الحالات',
          'متابعة إثباتات الدفع',
        ],
      },
    ],
    adminCredentials: [],
  };
}

let cachedDb: StoreDatabase | null = null;

export function loadDb(): StoreDatabase {
  if (cachedDb) return cachedDb;
  ensureDirs();
  if (!fs.existsSync(DB_FILE)) {
    const initial = createInitialData();
    fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2), 'utf-8');
    cachedDb = initial;
    return cachedDb;
  }
  const raw = fs.readFileSync(DB_FILE, 'utf-8');
  cachedDb = JSON.parse(raw) as StoreDatabase;
  return cachedDb;
}

export function saveDb(db: StoreDatabase): void {
  ensureDirs();
  const tmpFile = `${DB_FILE}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf-8');
  fs.renameSync(tmpFile, DB_FILE);
  cachedDb = db;
}

export function computeVariantPrice(
  variant: { priceYER: number; priceSAR: number },
  currency: CurrencyCode,
  currencySettings: CurrencySettings
): number {
  if (currency === 'SAR') {
    if (currencySettings.pricingMode === 'exchange_rate' && currencySettings.sarToYerRate > 0) {
      return Math.round((variant.priceYER / currencySettings.sarToYerRate) * 100) / 100;
    }
    return variant.priceSAR;
  }
  return variant.priceYER;
}

export function computeShippingFee(
  rate: ShippingRate,
  currency: CurrencyCode,
  currencySettings: CurrencySettings
): number {
  if (currency === 'SAR') {
    if (currencySettings.pricingMode === 'exchange_rate' && currencySettings.sarToYerRate > 0) {
      return Math.round((rate.feeYER / currencySettings.sarToYerRate) * 100) / 100;
    }
    return rate.feeSAR;
  }
  return rate.feeYER;
}

export function getAdminUsersPublic(db: StoreDatabase): AdminUser[] {
  return db.adminCredentials.map((c, idx) => ({
    id: `admin-${idx + 1}`,
    name: c.name,
    email: c.email,
    role: c.role,
    active: true,
    createdAt: c.createdAt,
  }));
}

export function getDashboardStats(db: StoreDatabase): AdminDashboardStats {
  const activeProducts = db.products.filter((p) => !p.archived && p.active);
  const lowStockVariantsCount = activeProducts.reduce((acc, p) => {
    return acc + p.variants.filter((v) => v.active && v.stock <= 5).length;
  }, 0);

  let confirmedRevenueYER = 0;
  let confirmedRevenueSAR = 0;
  let processingOrdersCount = 0;

  for (const order of db.orders) {
    if (order.orderStatus === 'processing') processingOrdersCount++;
    if (order.paymentStatus === 'confirmed') {
      if (order.currency === 'YER') confirmedRevenueYER += order.total;
      if (order.currency === 'SAR') confirmedRevenueSAR += order.total;
    }
  }

  const pendingReviewCount = db.paymentSubmissions.filter((s) => s.status === 'awaiting_review').length;

  return {
    totalOrders: db.orders.length,
    pendingReviewCount,
    processingOrdersCount,
    activeProductsCount: activeProducts.length,
    lowStockVariantsCount,
    confirmedRevenueYER,
    confirmedRevenueSAR,
  };
}

export function normalizePhoneDigits(phone: string): string {
  return phone.replace(/[^\d]/g, '');
}

export function createOrderNumber(db: StoreDatabase): string {
  const base = 1040 + db.orders.length + 1;
  const suffix = crypto.randomInt(10, 99);
  return `SBA-${base}${suffix}`;
}

export function isValidOrderTransition(current: OrderStatus, next: OrderStatus): boolean {
  if (current === next) return true;
  const map: Record<OrderStatus, OrderStatus[]> = {
    new: ['awaiting_payment', 'processing', 'cancelled'],
    awaiting_payment: ['processing', 'cancelled'],
    processing: ['shipped', 'delivered', 'completed', 'cancelled'],
    shipped: ['delivered', 'completed', 'cancelled'],
    delivered: ['completed'],
    completed: [],
    cancelled: [],
  };
  return map[current]?.includes(next) ?? false;
}
