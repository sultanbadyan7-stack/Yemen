import crypto from 'crypto';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  UPLOADS_DIR,
  computeShippingFee,
  computeVariantPrice,
  createOrderNumber,
  getAdminUsersPublic,
  getDashboardStats,
  hashPassword,
  isValidOrderTransition,
  loadDb,
  normalizePhoneDigits,
  saveDb,
  verifyPassword,
} from './server/store.ts';
import type {
  AdminRole,
  CurrencyCode,
  Order,
  OrderStatus,
  PaymentSubmission,
  Product,
  ProductVariant,
} from './src/types/store.ts';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

interface AdminSessionPayload {
  email: string;
  name: string;
  role: AdminRole;
  exp: number;
}

interface AuthenticatedRequest extends Request {
  admin?: AdminSessionPayload;
}

function signAdminToken(payload: Omit<AdminSessionPayload, 'exp'>): string {
  const full: AdminSessionPayload = {
    ...payload,
    exp: Date.now() + 12 * 60 * 60 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(full)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyAdminToken(token: string): AdminSessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as AdminSessionPayload;
    if (!parsed.exp || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

function timingSafeCompareStrings(a: string, b: string): boolean {
  const ha = crypto.createHash('sha256').update(a).digest();
  const hb = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

// Simple sliding-window rate limiter
const rateBuckets = new Map<string, number[]>();
function createRateLimiter(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const key = `${req.path}:${req.ip || 'unknown'}`;
    const now = Date.now();
    const history = (rateBuckets.get(key) || []).filter((t) => now - t < windowMs);
    if (history.length >= maxRequests) {
      res.status(429).json({ error: 'تم تجاوز الحد المسموح من المحاولات. يرجى الانتظار قليلاً والمحاولة لاحقاً.' });
      return;
    }
    history.push(now);
    rateBuckets.set(key, history);
    next();
  };
}

function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'مطلوب تسجيل دخول الإدارة للمتابعة.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  const payload = verifyAdminToken(token);
  if (!payload) {
    res.status(401).json({ error: 'انتهت صلاحية جلسة الإدارة، يرجى تسجيل الدخول مجدداً.' });
    return;
  }
  req.admin = payload;
  next();
}

function requireOwner(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  if (!req.admin || req.admin.role !== 'owner') {
    res.status(403).json({ error: 'هذا الإجراء متاح لصاحب المتجر (Owner) فقط.' });
    return;
  }
  next();
}

function sanitizeCartSessionId(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!/^[a-zA-Z0-9_-]{8,64}$/.test(trimmed)) return null;
  return trimmed;
}

function slugify(input: string): string {
  const base = input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06FF\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
  return base || `item-${Date.now()}`;
}

function parseAndValidateReceiptImage(dataUrl: string): { buffer: Buffer; ext: string } | null {
  if (typeof dataUrl !== 'string') return null;
  const match = dataUrl.match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) return null;

  const mime = match[1];
  const base64Data = match[2];
  const buffer = Buffer.from(base64Data, 'base64');

  // Enforce 5MB max file size
  if (buffer.length === 0 || buffer.length > 5 * 1024 * 1024) {
    return null;
  }

  // Verify magic bytes strictly
  const isJpeg = buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isPng =
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a;
  const isWebp =
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP';

  if ((mime === 'image/jpeg' || mime === 'image/jpg') && isJpeg) return { buffer, ext: 'jpg' };
  if (mime === 'image/png' && isPng) return { buffer, ext: 'png' };
  if (mime === 'image/webp' && isWebp) return { buffer, ext: 'webp' };
  return null;
}

function verifyOrderAccess(order: Order, token?: unknown, phone?: unknown): boolean {
  if (typeof token === 'string' && token.trim().length > 0) {
    if (timingSafeCompareStrings(token.trim(), order.trackingToken)) return true;
  }
  if (typeof phone === 'string' && phone.trim().length >= 6) {
    const reqDigits = normalizePhoneDigits(phone);
    const orderDigits = normalizePhoneDigits(order.customer.phone);
    if (reqDigits.length >= 6 && orderDigits.endsWith(reqDigits.slice(-9))) {
      return true;
    }
  }
  return false;
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '8mb' }));

  const loginLimiter = createRateLimiter(10, 5 * 60 * 1000);
  const checkoutLimiter = createRateLimiter(15, 5 * 60 * 1000);
  const uploadLimiter = createRateLimiter(15, 5 * 60 * 1000);

  // ==================== PUBLIC STOREFRONT ROUTES ====================

  app.get('/api/bootstrap', (_req, res) => {
    const db = loadDb();
    res.json({
      settings: db.settings,
      currencies: db.currencies,
      categories: db.categories.filter((c) => c.active).sort((a, b) => a.sortOrder - b.sortOrder),
      brands: db.brands.filter((b) => b.active),
      paymentMethods: db.paymentMethods.filter((m) => m.active),
      shippingRegions: db.shippingRegions.filter((r) => r.active),
      shippingRates: db.shippingRates.filter((r) => r.active),
    });
  });

  app.get('/api/categories', (_req, res) => {
    const db = loadDb();
    const activeProducts = db.products.filter((p) => !p.archived && p.active);
    const categories = db.categories
      .filter((c) => c.active)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((cat) => ({
        ...cat,
        productCount: activeProducts.filter((p) => p.categoryId === cat.id).length,
      }));
    res.json({ categories });
  });

  app.get('/api/products', (req, res) => {
    const db = loadDb();
    const {
      category,
      brand,
      q,
      featured,
      offer,
      minPrice,
      maxPrice,
      currency,
      sort,
    } = req.query;

    const activeCurrency: CurrencyCode = currency === 'SAR' ? 'SAR' : 'YER';

    let items = db.products.filter((p) => !p.archived && p.active && p.variants.some((v) => v.active));

    if (typeof category === 'string' && category.trim()) {
      items = items.filter((p) => p.categoryId === category || db.categories.find((c) => c.slug === category)?.id === p.categoryId);
    }
    if (typeof brand === 'string' && brand.trim()) {
      items = items.filter((p) => p.brandId === brand || db.brands.find((b) => b.slug === brand)?.id === p.brandId);
    }
    if (featured === 'true') {
      items = items.filter((p) => p.isFeatured);
    }
    if (offer === 'true') {
      items = items.filter((p) => p.isOffer);
    }
    if (typeof q === 'string' && q.trim()) {
      const term = q.trim().toLowerCase();
      items = items.filter(
        (p) =>
          p.name.toLowerCase().includes(term) ||
          p.shortDescription.toLowerCase().includes(term) ||
          p.description.toLowerCase().includes(term) ||
          p.notes.top.toLowerCase().includes(term) ||
          p.notes.heart.toLowerCase().includes(term) ||
          p.notes.base.toLowerCase().includes(term)
      );
    }

    const getMinProductPrice = (p: Product): number => {
      const activeVariants = p.variants.filter((v) => v.active);
      if (activeVariants.length === 0) return 0;
      return Math.min(...activeVariants.map((v) => computeVariantPrice(v, activeCurrency, db.currencies)));
    };

    if (typeof minPrice === 'string' && minPrice !== '' && !Number.isNaN(Number(minPrice))) {
      const minVal = Number(minPrice);
      items = items.filter((p) => getMinProductPrice(p) >= minVal);
    }
    if (typeof maxPrice === 'string' && maxPrice !== '' && !Number.isNaN(Number(maxPrice))) {
      const maxVal = Number(maxPrice);
      items = items.filter((p) => getMinProductPrice(p) <= maxVal);
    }

    if (sort === 'price_asc') {
      items = [...items].sort((a, b) => getMinProductPrice(a) - getMinProductPrice(b));
    } else if (sort === 'price_desc') {
      items = [...items].sort((a, b) => getMinProductPrice(b) - getMinProductPrice(a));
    } else if (sort === 'featured') {
      items = [...items].sort((a, b) => Number(b.isFeatured) - Number(a.isFeatured));
    }

    res.json({ products: items });
  });

  app.get('/api/products/:slug', (req, res) => {
    const db = loadDb();
    const product = db.products.find((p) => p.slug === req.params.slug && !p.archived && p.active);
    if (!product) {
      res.status(404).json({ error: 'العطر المطلوب غير متوفر.' });
      return;
    }
    const related = db.products
      .filter((p) => p.id !== product.id && !p.archived && p.active && (p.categoryId === product.categoryId || p.isFeatured))
      .slice(0, 4);
    res.json({ product, related });
  });

  // ==================== CART ROUTES ====================

  app.get('/api/cart', (req, res) => {
    const sessionId = sanitizeCartSessionId(req.headers['x-cart-session']);
    if (!sessionId) {
      res.json({ items: [] });
      return;
    }
    const db = loadDb();
    const rawItems = db.carts[sessionId] || [];
    // Hydrate with latest prices and stock bounds
    const hydrated = rawItems
      .map((item) => {
        const product = db.products.find((p) => p.id === item.productId && !p.archived && p.active);
        const variant = product?.variants.find((v) => v.id === item.variantId && v.active);
        if (!product || !variant) return null;
        return {
          ...item,
          productName: product.name,
          productSlug: product.slug,
          image: product.images.find((i) => i.isPrimary)?.url || product.images[0]?.url || '',
          sizeLabel: variant.sizeLabel,
          unitPriceYER: variant.priceYER,
          unitPriceSAR: computeVariantPrice(variant, 'SAR', db.currencies),
          maxStock: variant.stock,
          quantity: Math.min(item.quantity, Math.max(variant.stock, 1)),
        };
      })
      .filter(Boolean);
    res.json({ items: hydrated });
  });

  app.post('/api/cart', (req, res) => {
    const sessionId = sanitizeCartSessionId(req.headers['x-cart-session']);
    if (!sessionId) {
      res.status(400).json({ error: 'معرف السلة غير صالح.' });
      return;
    }
    const { productId, variantId, quantity } = req.body as {
      productId?: string;
      variantId?: string;
      quantity?: number;
    };
    const qty = Math.floor(Number(quantity) || 1);
    if (!productId || !variantId || qty < 1 || qty > 50) {
      res.status(400).json({ error: 'بيانات المنتج أو الكمية غير صالحة.' });
      return;
    }
    const db = loadDb();
    const product = db.products.find((p) => p.id === productId && !p.archived && p.active);
    const variant = product?.variants.find((v) => v.id === variantId && v.active);
    if (!product || !variant) {
      res.status(404).json({ error: 'الحجم أو المنتج المختار غير متوفر.' });
      return;
    }
    if (variant.stock < 1) {
      res.status(400).json({ error: 'نفدت الكمية المتوفرة لهذا الحجم حالياً.' });
      return;
    }

    const cart = db.carts[sessionId] ? [...db.carts[sessionId]] : [];
    const existingIndex = cart.findIndex((i) => i.variantId === variantId);
    if (existingIndex >= 0) {
      const nextQty = Math.min(cart[existingIndex].quantity + qty, variant.stock);
      cart[existingIndex] = { ...cart[existingIndex], quantity: nextQty, maxStock: variant.stock };
    } else {
      cart.push({
        id: crypto.randomUUID(),
        productId: product.id,
        variantId: variant.id,
        productName: product.name,
        productSlug: product.slug,
        image: product.images.find((i) => i.isPrimary)?.url || product.images[0]?.url || '',
        sizeLabel: variant.sizeLabel,
        unitPriceYER: variant.priceYER,
        unitPriceSAR: computeVariantPrice(variant, 'SAR', db.currencies),
        quantity: Math.min(qty, variant.stock),
        maxStock: variant.stock,
      });
    }
    db.carts[sessionId] = cart;
    saveDb(db);
    res.json({ items: cart });
  });

  app.patch('/api/cart', (req, res) => {
    const sessionId = sanitizeCartSessionId(req.headers['x-cart-session']);
    if (!sessionId) {
      res.status(400).json({ error: 'معرف السلة غير صالح.' });
      return;
    }
    const { variantId, quantity } = req.body as { variantId?: string; quantity?: number };
    const qty = Math.floor(Number(quantity));
    if (!variantId || Number.isNaN(qty)) {
      res.status(400).json({ error: 'طلب تعديل السلة غير صالح.' });
      return;
    }
    const db = loadDb();
    const cart = db.carts[sessionId] ? [...db.carts[sessionId]] : [];
    if (qty <= 0) {
      db.carts[sessionId] = cart.filter((i) => i.variantId !== variantId);
    } else {
      const product = db.products.find((p) => p.variants.some((v) => v.id === variantId) && !p.archived && p.active);
      const variant = product?.variants.find((v) => v.id === variantId && v.active);
      if (!variant) {
        db.carts[sessionId] = cart.filter((i) => i.variantId !== variantId);
      } else {
        db.carts[sessionId] = cart.map((item) =>
          item.variantId === variantId
            ? { ...item, quantity: Math.min(qty, Math.max(variant.stock, 1)), maxStock: variant.stock }
            : item
        );
      }
    }
    saveDb(db);
    res.json({ items: db.carts[sessionId] });
  });

  app.delete('/api/cart', (req, res) => {
    const sessionId = sanitizeCartSessionId(req.headers['x-cart-session']);
    if (!sessionId) {
      res.json({ items: [] });
      return;
    }
    const db = loadDb();
    delete db.carts[sessionId];
    saveDb(db);
    res.json({ items: [] });
  });

  // ==================== CHECKOUT & ORDER TRACKING ====================

  app.post('/api/checkout', checkoutLimiter, (req, res) => {
    const sessionId = sanitizeCartSessionId(req.headers['x-cart-session']);
    const {
      fullName,
      phone,
      regionId,
      rateId,
      addressDetails,
      currency,
      items: submittedItems,
    } = req.body as {
      fullName?: string;
      phone?: string;
      regionId?: string;
      rateId?: string;
      addressDetails?: string;
      currency?: CurrencyCode;
      items?: Array<{ productId: string; variantId: string; quantity: number }>;
    };

    if (!fullName || fullName.trim().length < 3) {
      res.status(400).json({ error: 'يرجى إدخال الاسم الكامل بشكل صحيح.' });
      return;
    }
    const phoneDigits = normalizePhoneDigits(phone || '');
    if (phoneDigits.length < 8 || phoneDigits.length > 15) {
      res.status(400).json({ error: 'يرجى إدخال رقم هاتف صحيح للتواصل.' });
      return;
    }

    const db = loadDb();
    const activeCurrency: CurrencyCode = currency === 'SAR' && db.currencies.sarEnabled ? 'SAR' : 'YER';

    const region = db.shippingRegions.find((r) => r.id === regionId && r.active);
    const rate = db.shippingRates.find((r) => r.id === rateId && r.regionId === regionId && r.active);
    if (!region || !rate) {
      res.status(400).json({ error: 'يرجى اختيار المحافظة والمنطقة المفعّلة للتوصيل.' });
      return;
    }

    // Use server cart or validated item list (prices ALWAYS computed on server!)
    const sourceItems =
      submittedItems && submittedItems.length > 0
        ? submittedItems
        : sessionId && db.carts[sessionId]
          ? db.carts[sessionId]
          : [];

    if (sourceItems.length === 0) {
      res.status(400).json({ error: 'سلة المشتريات فارغة.' });
      return;
    }

    // Validate stock and build immutable order snapshot BEFORE mutating stock
    const stagedDeductions: Array<{
      product: Product;
      variant: ProductVariant;
      qty: number;
      unitPrice: number;
    }> = [];

    for (const rawItem of sourceItems) {
      const qty = Math.floor(Number(rawItem.quantity));
      if (!rawItem.variantId || qty < 1 || qty > 50) {
        res.status(400).json({ error: 'كمية غير صالحة لأحد المنتجات في السلة.' });
        return;
      }
      const product = db.products.find((p) => p.id === rawItem.productId && !p.archived && p.active);
      const variant = product?.variants.find((v) => v.id === rawItem.variantId && v.active);
      if (!product || !variant) {
        res.status(400).json({ error: 'أحد العطور المختارة لم يعد متوفراً.' });
        return;
      }
      if (variant.stock < qty) {
        res.status(400).json({
          error: `الكمية المطلوبة من "${product.name} (${variant.sizeLabel})" غير متوفرة. المتاح حالياً: ${variant.stock}.`,
        });
        return;
      }
      const unitPrice = computeVariantPrice(variant, activeCurrency, db.currencies);
      stagedDeductions.push({ product, variant, qty, unitPrice });
    }

    // Server-side totals calculation
    const subtotal =
      Math.round(stagedDeductions.reduce((sum, d) => sum + d.unitPrice * d.qty, 0) * 100) / 100;
    const shippingFee = computeShippingFee(rate, activeCurrency, db.currencies);
    const total = Math.round((subtotal + shippingFee) * 100) / 100;

    const orderNumber = createOrderNumber(db);
    const trackingToken = crypto.randomBytes(18).toString('hex');
    const now = new Date().toISOString();

    // Atomic stock deduction & movement logging
    for (const d of stagedDeductions) {
      const prev = d.variant.stock;
      d.variant.stock = prev - d.qty;
      db.inventoryMovements.unshift({
        id: crypto.randomUUID(),
        variantId: d.variant.id,
        productId: d.product.id,
        productName: d.product.name,
        sizeLabel: d.variant.sizeLabel,
        change: -d.qty,
        previousStock: prev,
        newStock: d.variant.stock,
        reason: 'حجز مخزون عند إنشاء الطلب',
        orderNumber,
        actor: 'العميل (طلب جديد)',
        createdAt: now,
      });
    }

    const order: Order = {
      id: crypto.randomUUID(),
      orderNumber,
      trackingToken,
      customer: {
        fullName: fullName.trim(),
        phone: phone!.trim(),
        regionId: region.id,
        regionName: region.name,
        rateId: rate.id,
        cityOrArea: rate.cityOrArea,
        addressDetails: (addressDetails || '').trim(),
      },
      currency: activeCurrency,
      exchangeRateAtCreation: db.currencies.sarToYerRate,
      subtotal,
      shippingFee,
      total,
      orderStatus: 'awaiting_payment',
      paymentStatus: 'awaiting_payment',
      items: stagedDeductions.map((d) => ({
        id: crypto.randomUUID(),
        productId: d.product.id,
        variantId: d.variant.id,
        productName: d.product.name,
        sizeLabel: d.variant.sizeLabel,
        quantity: d.qty,
        unitPrice: d.unitPrice,
        lineTotal: Math.round(d.unitPrice * d.qty * 100) / 100,
      })),
      statusHistory: [
        {
          id: crypto.randomUUID(),
          orderStatus: 'awaiting_payment',
          paymentStatus: 'awaiting_payment',
          note: 'تم إنشاء الطلب وحفظ الأسعار والعملة. بانتظار اختيار وسيلة الدفع المسبق ورفع إثبات التحويل.',
          actor: 'النظام',
          createdAt: now,
        },
      ],
      paymentSubmissions: [],
      createdAt: now,
      updatedAt: now,
    };

    db.orders.unshift(order);
    if (sessionId && db.carts[sessionId]) {
      delete db.carts[sessionId];
    }
    saveDb(db);

    res.status(201).json({ order });
  });

  app.get('/api/orders/:number', (req, res) => {
    const db = loadDb();
    const order = db.orders.find((o) => o.orderNumber.toUpperCase() === req.params.number.toUpperCase());
    if (!order) {
      res.status(404).json({ error: 'لم يتم العثور على طلب بهذا الرقم.' });
      return;
    }
    const { token, phone } = req.query;
    if (!verifyOrderAccess(order, token, phone)) {
      res.status(403).json({ error: 'يرجى إدخال رقم الهاتف المسجل في الطلب أو استخدام رابط التتبع الآمن.' });
      return;
    }
    res.json({ order });
  });

  app.post('/api/orders/:number/select-payment', (req, res) => {
    const db = loadDb();
    const order = db.orders.find((o) => o.orderNumber.toUpperCase() === req.params.number.toUpperCase());
    if (!order) {
      res.status(404).json({ error: 'الطلب غير موجود.' });
      return;
    }
    const { paymentMethodId, token, phone } = req.body as {
      paymentMethodId?: string;
      token?: string;
      phone?: string;
    };
    if (!verifyOrderAccess(order, token, phone)) {
      res.status(403).json({ error: 'غير مصرح بتعديل هذا الطلب.' });
      return;
    }
    const method = db.paymentMethods.find((m) => m.id === paymentMethodId && m.active);
    if (!method) {
      res.status(400).json({ error: 'وسيلة الدفع المختارة غير متاحة.' });
      return;
    }
    order.selectedPaymentMethodId = method.id;
    order.selectedPaymentMethodName = method.name;
    order.updatedAt = new Date().toISOString();
    saveDb(db);
    res.json({ order });
  });

  app.post('/api/payments/:orderNumber/proof', uploadLimiter, (req, res) => {
    const db = loadDb();
    const order = db.orders.find((o) => o.orderNumber.toUpperCase() === req.params.orderNumber.toUpperCase());
    if (!order) {
      res.status(404).json({ error: 'الطلب غير موجود.' });
      return;
    }
    const { paymentMethodId, receiptDataUrl, transferReference, senderNote, token, phone } = req.body as {
      paymentMethodId?: string;
      receiptDataUrl?: string;
      transferReference?: string;
      senderNote?: string;
      token?: string;
      phone?: string;
    };

    if (!verifyOrderAccess(order, token, phone)) {
      res.status(403).json({ error: 'رمز متابعة الطلب غير صالح.' });
      return;
    }
    if (order.paymentStatus === 'confirmed') {
      res.status(400).json({ error: 'تم تأكيد الدفع لهذا الطلب مسبقاً.' });
      return;
    }
    const method = db.paymentMethods.find((m) => m.id === (paymentMethodId || order.selectedPaymentMethodId) && m.active);
    if (!method) {
      res.status(400).json({ error: 'يرجى اختيار وسيلة دفع مفعّلة.' });
      return;
    }
    const parsedFile = parseAndValidateReceiptImage(receiptDataUrl || '');
    if (!parsedFile) {
      res.status(400).json({
        error: 'يرجى رفع صورة صالحة لإثبات التحويل بصيغة JPG أو PNG أو WebP وبحجم لا يتجاوز 5 ميجابايت.',
      });
      return;
    }

    const safeFilename = `proof-${crypto.randomUUID()}.${parsedFile.ext}`;
    const targetPath = path.resolve(UPLOADS_DIR, safeFilename);
    if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: 'مسار الملف غير صالح.' });
      return;
    }
    fs.writeFileSync(targetPath, parsedFile.buffer);

    const receiptImageUrl = `/api/uploads/${safeFilename}`;
    const now = new Date().toISOString();
    const submission: PaymentSubmission = {
      id: crypto.randomUUID(),
      orderId: order.id,
      orderNumber: order.orderNumber,
      paymentMethodId: method.id,
      paymentMethodName: method.name,
      receiptImageUrl,
      transferReference: (transferReference || '').trim(),
      senderNote: (senderNote || '').trim(),
      status: 'awaiting_review',
      reviewNote: '',
      submittedAt: now,
    };

    // Business Rule: Uploading proof NEVER marks order as paid!
    order.selectedPaymentMethodId = method.id;
    order.selectedPaymentMethodName = method.name;
    order.paymentStatus = 'awaiting_review';
    order.orderStatus = 'awaiting_payment';
    order.updatedAt = now;
    order.paymentSubmissions.unshift(submission);
    order.statusHistory.unshift({
      id: crypto.randomUUID(),
      orderStatus: 'awaiting_payment',
      paymentStatus: 'awaiting_review',
      note: `تم رفع إثبات التحويل (${method.name}) وهو الآن بانتظار المراجعة والاعتماد من الإدارة.`,
      actor: 'العميل',
      createdAt: now,
    });

    db.paymentSubmissions.unshift(submission);
    saveDb(db);

    res.status(201).json({ order, submission });
  });

  app.get('/api/uploads/:filename', (req, res) => {
    const filename = path.basename(req.params.filename);
    if (!/^[a-zA-Z0-9._-]+$/.test(filename)) {
      res.status(400).json({ error: 'اسم الملف غير صالح.' });
      return;
    }
    const db = loadDb();
    // Authorize either Admin Bearer token or valid order tracking token
    let authorized = false;
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ') && verifyAdminToken(authHeader.slice(7).trim())) {
      authorized = true;
    } else if (typeof req.query.adminToken === 'string' && verifyAdminToken(req.query.adminToken)) {
      authorized = true;
    } else if (typeof req.query.order === 'string' && typeof req.query.token === 'string') {
      const order = db.orders.find((o) => o.orderNumber.toUpperCase() === String(req.query.order).toUpperCase());
      if (order && timingSafeCompareStrings(String(req.query.token), order.trackingToken)) {
        authorized = true;
      }
    }

    if (!authorized) {
      res.status(403).json({ error: 'غير مصرح بعرض هذا الملف.' });
      return;
    }

    const resolved = path.resolve(UPLOADS_DIR, filename);
    if (!resolved.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'الملف غير موجود.' });
      return;
    }
    res.sendFile(resolved);
  });

  // ==================== ADMIN AUTH ROUTES ====================

  app.get('/api/admin/auth-status', (_req, res) => {
    const db = loadDb();
    const hasEnvPasscode = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0);
    const hasStoredOwner = db.adminCredentials.some((c) => c.role === 'owner');
    res.json({
      hasEnvPasscode,
      bootstrapRequired: !hasEnvPasscode && !hasStoredOwner,
    });
  });

  app.post('/api/admin/bootstrap', loginLimiter, (req, res) => {
    const hasEnvPasscode = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0);
    const db = loadDb();
    if (hasEnvPasscode || db.adminCredentials.some((c) => c.role === 'owner')) {
      res.status(403).json({ error: 'تم إعداد حساب المالك مسبقاً.' });
      return;
    }
    const { name, email, password } = req.body as { name?: string; email?: string; password?: string };
    if (!name || name.trim().length < 2 || !email || !email.includes('@') || !password || password.length < 8) {
      res.status(400).json({ error: 'يرجى إدخال الاسم والبريد الإلكتروني وكلمة مرور لا تقل عن 8 أحرف.' });
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    db.adminCredentials.push({
      name: name.trim(),
      email: normalizedEmail,
      role: 'owner',
      passwordHash: hashPassword(password),
      createdAt: new Date().toISOString(),
    });
    saveDb(db);

    const token = signAdminToken({ email: normalizedEmail, name: name.trim(), role: 'owner' });
    res.status(201).json({
      token,
      user: { email: normalizedEmail, name: name.trim(), role: 'owner' },
    });
  });

  app.post('/api/admin/login', loginLimiter, (req, res) => {
    const { email, password } = req.body as { email?: string; password?: string };
    if (!password || typeof password !== 'string') {
      res.status(400).json({ error: 'يرجى إدخال كلمة المرور.' });
      return;
    }

    const envPasscode = process.env.ADMIN_PASSCODE?.trim();
    if (envPasscode && timingSafeCompareStrings(password, envPasscode)) {
      const user = {
        email: (email || 'owner@store.local').trim().toLowerCase(),
        name: 'صاحب المتجر',
        role: 'owner' as AdminRole,
      };
      const token = signAdminToken(user);
      res.json({ token, user });
      return;
    }

    const db = loadDb();
    const normalizedEmail = (email || '').trim().toLowerCase();
    const matched = db.adminCredentials.find((c) =>
      normalizedEmail ? c.email === normalizedEmail : c.role === 'owner'
    );

    if (!matched || !verifyPassword(password, matched.passwordHash)) {
      res.status(401).json({ error: 'بيانات الدخول غير صحيحة.' });
      return;
    }

    const user = { email: matched.email, name: matched.name, role: matched.role };
    const token = signAdminToken(user);
    res.json({ token, user });
  });

  app.get('/api/admin/me', requireAdmin, (req: AuthenticatedRequest, res) => {
    res.json({ user: req.admin });
  });

  // ==================== ADMIN MANAGEMENT ROUTES ====================

  app.get('/api/admin/overview', requireAdmin, (req: AuthenticatedRequest, res) => {
    const db = loadDb();
    res.json({
      stats: getDashboardStats(db),
      products: db.products,
      categories: db.categories,
      brands: db.brands,
      inventoryMovements: db.inventoryMovements.slice(0, 100),
      orders: db.orders,
      paymentSubmissions: db.paymentSubmissions,
      paymentMethods: db.paymentMethods,
      shippingRegions: db.shippingRegions,
      shippingRates: db.shippingRates,
      currencies: db.currencies,
      settings: db.settings,
      roles: db.roles,
      users: req.admin?.role === 'owner' ? getAdminUsersPublic(db) : [],
    });
  });

  app.get('/api/admin/orders', requireAdmin, (_req, res) => {
    const db = loadDb();
    res.json({ orders: db.orders });
  });

  app.patch('/api/admin/orders/:id', requireAdmin, (req: AuthenticatedRequest, res) => {
    const db = loadDb();
    const order = db.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'الطلب غير موجود.' });
      return;
    }
    const { orderStatus, shipmentNumber, carrierName, note } = req.body as {
      orderStatus?: OrderStatus;
      shipmentNumber?: string;
      carrierName?: string;
      note?: string;
    };

    const now = new Date().toISOString();
    if (orderStatus && orderStatus !== order.orderStatus) {
      if (!isValidOrderTransition(order.orderStatus, orderStatus)) {
        res.status(400).json({ error: 'انتقال حالة الطلب غير مسموح به منطقياً.' });
        return;
      }
      if (orderStatus === 'processing' && order.paymentStatus !== 'confirmed') {
        res.status(400).json({ error: 'لا يمكن تحويل الطلب إلى "قيد التجهيز" قبل اعتماد إثبات الدفع.' });
        return;
      }
      order.orderStatus = orderStatus;
    }

    if (typeof shipmentNumber === 'string') order.shipmentNumber = shipmentNumber.trim();
    if (typeof carrierName === 'string') order.carrierName = carrierName.trim();
    order.updatedAt = now;

    order.statusHistory.unshift({
      id: crypto.randomUUID(),
      orderStatus: order.orderStatus,
      paymentStatus: order.paymentStatus,
      note: (note || `تم تحديث بيانات الطلب من لوحة الإدارة.`).trim(),
      actor: req.admin?.name || 'الإدارة',
      createdAt: now,
    });

    saveDb(db);
    res.json({ order });
  });

  app.post('/api/admin/payments/:submissionId/review', requireAdmin, (req: AuthenticatedRequest, res) => {
    const db = loadDb();
    const submission = db.paymentSubmissions.find((s) => s.id === req.params.submissionId);
    if (!submission) {
      res.status(404).json({ error: 'إثبات الدفع غير موجود.' });
      return;
    }
    const order = db.orders.find((o) => o.id === submission.orderId);
    if (!order) {
      res.status(404).json({ error: 'الطلب المرتبط غير موجود.' });
      return;
    }

    const { decision, reviewNote } = req.body as { decision?: 'approved' | 'rejected'; reviewNote?: string };
    if (decision !== 'approved' && decision !== 'rejected') {
      res.status(400).json({ error: 'القرار يجب أن يكون اعتماد أو رفض.' });
      return;
    }
    if (decision === 'rejected' && (!reviewNote || reviewNote.trim().length < 3)) {
      res.status(400).json({ error: 'يرجى كتابة سبب الرفض ليظهر للعميل.' });
      return;
    }

    const now = new Date().toISOString();
    submission.status = decision;
    submission.reviewNote = (reviewNote || '').trim();
    submission.reviewedBy = req.admin?.name || 'الإدارة';
    submission.reviewedAt = now;

    // Mirror onto order's embedded submissions
    const embedded = order.paymentSubmissions.find((s) => s.id === submission.id);
    if (embedded) {
      embedded.status = decision;
      embedded.reviewNote = submission.reviewNote;
      embedded.reviewedBy = submission.reviewedBy;
      embedded.reviewedAt = now;
    }

    if (decision === 'approved') {
      order.paymentStatus = 'confirmed';
      order.orderStatus = 'processing';
      order.statusHistory.unshift({
        id: crypto.randomUUID(),
        orderStatus: 'processing',
        paymentStatus: 'confirmed',
        note: submission.reviewNote || 'تمت مراجعة إثبات التحويل واعتماد الدفع. الطلب الآن قيد التجهيز.',
        actor: req.admin?.name || 'الإدارة',
        createdAt: now,
      });
    } else {
      order.paymentStatus = 'rejected';
      order.orderStatus = 'awaiting_payment';
      order.statusHistory.unshift({
        id: crypto.randomUUID(),
        orderStatus: 'awaiting_payment',
        paymentStatus: 'rejected',
        note: `تم رفض إثبات التحويل: ${submission.reviewNote}`,
        actor: req.admin?.name || 'الإدارة',
        createdAt: now,
      });
    }

    order.updatedAt = now;
    saveDb(db);
    res.json({ order, submission });
  });

  // Products CRUD + Soft Archive
  app.post('/api/admin/products', requireAdmin, (req, res) => {
    const db = loadDb();
    const body = req.body as Partial<Product>;
    if (!body.name || !body.categoryId || !body.brandId) {
      res.status(400).json({ error: 'اسم العطر والتصنيف والعلامة التجارية حقول مطلوبة.' });
      return;
    }
    const id = `prod-${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();
    const product: Product = {
      id,
      name: body.name.trim(),
      slug: body.slug ? slugify(body.slug) : `${slugify(body.name)}-${id.slice(-4)}`,
      categoryId: body.categoryId,
      brandId: body.brandId,
      shortDescription: (body.shortDescription || '').trim(),
      description: (body.description || '').trim(),
      concentration: (body.concentration || 'Eau de Parfum').trim(),
      notes: body.notes || { top: '', heart: '', base: '' },
      rating: body.rating ?? null,
      reviewCount: body.reviewCount ?? 0,
      isFeatured: Boolean(body.isFeatured),
      isOffer: Boolean(body.isOffer),
      offerLabel: body.offerLabel?.trim() || '',
      active: body.active ?? true,
      archived: false,
      images:
        body.images && body.images.length > 0
          ? body.images
          : [
              {
                id: crypto.randomUUID(),
                url: '/src/assets/images/perfume_obsidian_amber_1796290642534.jpg',
                alt: body.name.trim(),
                isPrimary: true,
                sortOrder: 1,
              },
            ],
      variants:
        body.variants && body.variants.length > 0
          ? body.variants.map((v) => ({ ...v, id: v.id || `var-${crypto.randomUUID().slice(0, 8)}`, productId: id }))
          : [
              {
                id: `var-${crypto.randomUUID().slice(0, 8)}`,
                productId: id,
                sizeLabel: '50 مل',
                sku: `SBA-${id.slice(-4).toUpperCase()}-50`,
                priceYER: 18000,
                priceSAR: 130,
                stock: 10,
                active: true,
              },
            ],
      createdAt: now,
    };

    db.products.unshift(product);
    saveDb(db);
    res.status(201).json({ product });
  });

  app.patch('/api/admin/products/:id', requireAdmin, (req, res) => {
    const db = loadDb();
    const idx = db.products.findIndex((p) => p.id === req.params.id);
    if (idx < 0) {
      res.status(404).json({ error: 'المنتج غير موجود.' });
      return;
    }
    const patch = req.body as Partial<Product>;
    const current = db.products[idx];
    db.products[idx] = {
      ...current,
      ...patch,
      id: current.id,
      variants: patch.variants || current.variants,
      images: patch.images || current.images,
    };
    saveDb(db);
    res.json({ product: db.products[idx] });
  });

  app.delete('/api/admin/products/:id', requireAdmin, (req, res) => {
    const db = loadDb();
    const product = db.products.find((p) => p.id === req.params.id);
    if (!product) {
      res.status(404).json({ error: 'المنتج غير موجود.' });
      return;
    }
    // Business rule: NEVER hard-delete products linked to past orders!
    const hasOrders = db.orders.some((o) => o.items.some((item) => item.productId === product.id));
    if (hasOrders) {
      product.archived = true;
      product.active = false;
      saveDb(db);
      res.json({
        mode: 'archived',
        message: 'تمت أرشفة المنتج وإخفاؤه من المتجر لارتباطه بطلبات سابقة.',
        product,
      });
      return;
    }
    db.products = db.products.filter((p) => p.id !== product.id);
    saveDb(db);
    res.json({ mode: 'deleted', message: 'تم حذف المنتج نهائياً لعدم ارتباطه بطلبات سابقة.' });
  });

  // Variants CRUD
  app.post('/api/admin/products/:id/variants', requireAdmin, (req, res) => {
    const db = loadDb();
    const product = db.products.find((p) => p.id === req.params.id);
    if (!product) {
      res.status(404).json({ error: 'المنتج غير موجود.' });
      return;
    }
    const { sizeLabel, sku, priceYER, priceSAR, stock, active } = req.body as Partial<ProductVariant>;
    if (!sizeLabel || Number(priceYER) <= 0) {
      res.status(400).json({ error: 'يرجى تحديد الحجم وسعر صالح.' });
      return;
    }
    const variant: ProductVariant = {
      id: `var-${crypto.randomUUID().slice(0, 8)}`,
      productId: product.id,
      sizeLabel: sizeLabel.trim(),
      sku: (sku || `SKU-${Date.now()}`).trim(),
      priceYER: Number(priceYER),
      priceSAR: Number(priceSAR) || Math.round(Number(priceYER) / Math.max(db.currencies.sarToYerRate, 1)),
      stock: Math.max(0, Math.floor(Number(stock) || 0)),
      active: active ?? true,
    };
    product.variants.push(variant);
    saveDb(db);
    res.status(201).json({ variant, product });
  });

  app.patch('/api/admin/variants/:variantId', requireAdmin, (req, res) => {
    const db = loadDb();
    for (const product of db.products) {
      const idx = product.variants.findIndex((v) => v.id === req.params.variantId);
      if (idx >= 0) {
        const patch = req.body as Partial<ProductVariant>;
        product.variants[idx] = {
          ...product.variants[idx],
          sizeLabel: patch.sizeLabel?.trim() ?? product.variants[idx].sizeLabel,
          sku: patch.sku?.trim() ?? product.variants[idx].sku,
          priceYER: patch.priceYER !== undefined ? Math.max(0, Number(patch.priceYER)) : product.variants[idx].priceYER,
          priceSAR: patch.priceSAR !== undefined ? Math.max(0, Number(patch.priceSAR)) : product.variants[idx].priceSAR,
          active: patch.active ?? product.variants[idx].active,
        };
        saveDb(db);
        res.json({ variant: product.variants[idx] });
        return;
      }
    }
    res.status(404).json({ error: 'الحجم المطلوب غير موجود.' });
  });

  app.delete('/api/admin/variants/:variantId', requireAdmin, (req, res) => {
    const db = loadDb();
    const hasOrders = db.orders.some((o) => o.items.some((i) => i.variantId === req.params.variantId));
    for (const product of db.products) {
      const v = product.variants.find((x) => x.id === req.params.variantId);
      if (v) {
        if (hasOrders) {
          v.active = false;
          saveDb(db);
          res.json({ mode: 'deactivated', message: 'تم تعطيل الحجم لارتباطه بطلبات سابقة.' });
          return;
        }
        product.variants = product.variants.filter((x) => x.id !== req.params.variantId);
        saveDb(db);
        res.json({ mode: 'deleted', message: 'تم حذف الحجم بنجاح.' });
        return;
      }
    }
    res.status(404).json({ error: 'الحجم غير موجود.' });
  });

  // Inventory adjustment
  app.post('/api/admin/inventory/adjust', requireAdmin, (req: AuthenticatedRequest, res) => {
    const db = loadDb();
    const { variantId, delta, reason } = req.body as { variantId?: string; delta?: number; reason?: string };
    const change = Math.trunc(Number(delta));
    if (!variantId || !change || Number.isNaN(change)) {
      res.status(400).json({ error: 'يرجى تحديد الحجم ومقدار التعديل.' });
      return;
    }
    for (const product of db.products) {
      const variant = product.variants.find((v) => v.id === variantId);
      if (variant) {
        const previousStock = variant.stock;
        const newStock = Math.max(0, previousStock + change);
        variant.stock = newStock;
        const movement = {
          id: crypto.randomUUID(),
          variantId: variant.id,
          productId: product.id,
          productName: product.name,
          sizeLabel: variant.sizeLabel,
          change: newStock - previousStock,
          previousStock,
          newStock,
          reason: (reason || 'تعديل مخزون إداري').trim(),
          actor: req.admin?.name || 'الإدارة',
          createdAt: new Date().toISOString(),
        };
        db.inventoryMovements.unshift(movement);
        saveDb(db);
        res.json({ variant, movement });
        return;
      }
    }
    res.status(404).json({ error: 'الحجم غير موجود.' });
  });

  // Categories & Brands
  app.post('/api/admin/categories', requireAdmin, (req, res) => {
    const db = loadDb();
    const { name, description, image, sortOrder, active } = req.body as {
      name?: string;
      description?: string;
      image?: string;
      sortOrder?: number;
      active?: boolean;
    };
    if (!name || !name.trim()) {
      res.status(400).json({ error: 'اسم التصنيف مطلوب.' });
      return;
    }
    const category = {
      id: `cat-${crypto.randomUUID().slice(0, 8)}`,
      name: name.trim(),
      slug: slugify(name),
      description: (description || '').trim(),
      image: image || '/src/assets/images/category_incense_oud_1796290643819.jpg',
      sortOrder: Number(sortOrder) || db.categories.length + 1,
      active: active ?? true,
    };
    db.categories.push(category);
    saveDb(db);
    res.status(201).json({ category });
  });

  app.patch('/api/admin/categories/:id', requireAdmin, (req, res) => {
    const db = loadDb();
    const idx = db.categories.findIndex((c) => c.id === req.params.id);
    if (idx < 0) {
      res.status(404).json({ error: 'التصنيف غير موجود.' });
      return;
    }
    db.categories[idx] = { ...db.categories[idx], ...req.body, id: db.categories[idx].id };
    saveDb(db);
    res.json({ category: db.categories[idx] });
  });

  app.delete('/api/admin/categories/:id', requireAdmin, (req, res) => {
    const db = loadDb();
    const inUse = db.products.some((p) => p.categoryId === req.params.id && !p.archived);
    if (inUse) {
      res.status(400).json({ error: 'لا يمكن حذف تصنيف مرتبط بمنتجات حالية؛ يمكنك تعطيله بدلاً من ذلك.' });
      return;
    }
    db.categories = db.categories.filter((c) => c.id !== req.params.id);
    saveDb(db);
    res.json({ ok: true });
  });

  app.post('/api/admin/brands', requireAdmin, (req, res) => {
    const db = loadDb();
    const { name, origin } = req.body as { name?: string; origin?: string };
    if (!name || !name.trim()) {
      res.status(400).json({ error: 'اسم العلامة التجارية مطلوب.' });
      return;
    }
    const brand = {
      id: `brand-${crypto.randomUUID().slice(0, 8)}`,
      name: name.trim(),
      slug: slugify(name),
      origin: (origin || 'اليمن').trim(),
      active: true,
    };
    db.brands.push(brand);
    saveDb(db);
    res.status(201).json({ brand });
  });

  // Payment Methods (Owner only)
  app.post('/api/admin/payment-methods', requireAdmin, requireOwner, (req, res) => {
    const db = loadDb();
    const { name, type, accountName, accountNumber, instructions, requiresProof, active } = req.body as {
      name?: string;
      type?: 'wallet' | 'exchange' | 'bank';
      accountName?: string;
      accountNumber?: string;
      instructions?: string;
      requiresProof?: boolean;
      active?: boolean;
    };
    if (!name || !accountName || !accountNumber) {
      res.status(400).json({ error: 'يرجى إدخال اسم الوسيلة واسم الحساب ورقم الحساب.' });
      return;
    }
    const method = {
      id: `pm-${crypto.randomUUID().slice(0, 8)}`,
      name: name.trim(),
      type: type || 'wallet',
      accountName: accountName.trim(),
      accountNumber: accountNumber.trim(),
      instructions: (instructions || '').trim(),
      requiresProof: requiresProof ?? true,
      active: active ?? true,
    };
    db.paymentMethods.push(method);
    saveDb(db);
    res.status(201).json({ paymentMethod: method });
  });

  app.patch('/api/admin/payment-methods/:id', requireAdmin, requireOwner, (req, res) => {
    const db = loadDb();
    const idx = db.paymentMethods.findIndex((m) => m.id === req.params.id);
    if (idx < 0) {
      res.status(404).json({ error: 'وسيلة الدفع غير موجودة.' });
      return;
    }
    db.paymentMethods[idx] = { ...db.paymentMethods[idx], ...req.body, id: db.paymentMethods[idx].id };
    saveDb(db);
    res.json({ paymentMethod: db.paymentMethods[idx] });
  });

  app.delete('/api/admin/payment-methods/:id', requireAdmin, requireOwner, (req, res) => {
    const db = loadDb();
    db.paymentMethods = db.paymentMethods.filter((m) => m.id !== req.params.id);
    saveDb(db);
    res.json({ ok: true });
  });

  // Shipping Regions & Rates
  app.post('/api/admin/shipping/regions', requireAdmin, (req, res) => {
    const db = loadDb();
    const { name, active } = req.body as { name?: string; active?: boolean };
    if (!name || !name.trim()) {
      res.status(400).json({ error: 'اسم المحافظة مطلوب.' });
      return;
    }
    const region = {
      id: `reg-${crypto.randomUUID().slice(0, 8)}`,
      name: name.trim(),
      active: active ?? true,
    };
    db.shippingRegions.push(region);
    saveDb(db);
    res.status(201).json({ region });
  });

  app.patch('/api/admin/shipping/regions/:id', requireAdmin, (req, res) => {
    const db = loadDb();
    const idx = db.shippingRegions.findIndex((r) => r.id === req.params.id);
    if (idx < 0) {
      res.status(404).json({ error: 'المحافظة غير موجودة.' });
      return;
    }
    db.shippingRegions[idx] = { ...db.shippingRegions[idx], ...req.body, id: db.shippingRegions[idx].id };
    saveDb(db);
    res.json({ region: db.shippingRegions[idx] });
  });

  app.post('/api/admin/shipping/rates', requireAdmin, (req, res) => {
    const db = loadDb();
    const { regionId, cityOrArea, feeYER, feeSAR, estimatedDays, active } = req.body as {
      regionId?: string;
      cityOrArea?: string;
      feeYER?: number;
      feeSAR?: number;
      estimatedDays?: string;
      active?: boolean;
    };
    if (!regionId || !cityOrArea) {
      res.status(400).json({ error: 'يرجى تحديد المحافظة والمدينة/المنطقة.' });
      return;
    }
    const rate = {
      id: `rate-${crypto.randomUUID().slice(0, 8)}`,
      regionId,
      cityOrArea: cityOrArea.trim(),
      feeYER: Math.max(0, Number(feeYER) || 0),
      feeSAR: Math.max(0, Number(feeSAR) || 0),
      estimatedDays: (estimatedDays || '2–4 أيام عمل').trim(),
      active: active ?? true,
    };
    db.shippingRates.push(rate);
    saveDb(db);
    res.status(201).json({ rate });
  });

  app.patch('/api/admin/shipping/rates/:id', requireAdmin, (req, res) => {
    const db = loadDb();
    const idx = db.shippingRates.findIndex((r) => r.id === req.params.id);
    if (idx < 0) {
      res.status(404).json({ error: 'منطقة التوصيل غير موجودة.' });
      return;
    }
    db.shippingRates[idx] = { ...db.shippingRates[idx], ...req.body, id: db.shippingRates[idx].id };
    saveDb(db);
    res.json({ rate: db.shippingRates[idx] });
  });

  app.delete('/api/admin/shipping/rates/:id', requireAdmin, (req, res) => {
    const db = loadDb();
    db.shippingRates = db.shippingRates.filter((r) => r.id !== req.params.id);
    saveDb(db);
    res.json({ ok: true });
  });

  // Currencies & Store Settings (Owner only)
  app.patch('/api/admin/currencies', requireAdmin, requireOwner, (req, res) => {
    const db = loadDb();
    const patch = req.body as Partial<typeof db.currencies>;
    db.currencies = {
      ...db.currencies,
      ...patch,
      sarToYerRate: patch.sarToYerRate && Number(patch.sarToYerRate) > 0 ? Number(patch.sarToYerRate) : db.currencies.sarToYerRate,
    };
    saveDb(db);
    res.json({ currencies: db.currencies });
  });

  app.patch('/api/admin/settings', requireAdmin, requireOwner, (req, res) => {
    const db = loadDb();
    db.settings = { ...db.settings, ...req.body };
    saveDb(db);
    res.json({ settings: db.settings });
  });

  app.post('/api/admin/users', requireAdmin, requireOwner, (req, res) => {
    const db = loadDb();
    const { name, email, password, role } = req.body as {
      name?: string;
      email?: string;
      password?: string;
      role?: AdminRole;
    };
    if (!name || !email || !email.includes('@') || !password || password.length < 8) {
      res.status(400).json({ error: 'يرجى إدخال الاسم والبريد وكلمة مرور من 8 أحرف على الأقل.' });
      return;
    }
    const normalizedEmail = email.trim().toLowerCase();
    if (db.adminCredentials.some((c) => c.email === normalizedEmail)) {
      res.status(400).json({ error: 'هذا البريد الإلكتروني مسجل مسبقاً.' });
      return;
    }
    db.adminCredentials.push({
      name: name.trim(),
      email: normalizedEmail,
      role: role === 'owner' ? 'owner' : 'manager',
      passwordHash: hashPassword(password),
      createdAt: new Date().toISOString(),
    });
    saveDb(db);
    res.status(201).json({ users: getAdminUsersPublic(db) });
  });

  // ==================== VITE / STATIC SERVING ====================

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
