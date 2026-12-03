import { useEffect, useState } from 'react';
import { Heart, Minus, Plus, ShoppingBag, Star } from 'lucide-react';
import { ProductCard } from '../components/ProductCard';
import { SafeImage } from '../components/SafeImage';
import { StatusLabel } from '../components/StatusBadge';
import { useStore } from '../context/StoreContext';
import { apiRequest, formatPrice, getVariantPrice } from '../lib/api';
import type { Product, ProductVariant } from '../types/store';

export function ProductDetailPage({ slug }: { slug: string }) {
  const { bootstrap, currency, addToCart, wishlist, toggleWishlist, navigate } = useStore();
  const [product, setProduct] = useState<Product | null>(null);
  const [related, setRelated] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [selectedVariantId, setSelectedVariantId] = useState<string>('');
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    setLoading(true);
    setError(null);
    setSelectedImageIdx(0);
    setQuantity(1);
    apiRequest<{ product: Product; related: Product[] }>(`/api/products/${encodeURIComponent(slug)}`)
      .then((res) => {
        setProduct(res.product);
        setRelated(res.related);
        const firstActive =
          res.product.variants.find((v) => v.active && v.stock > 0) ||
          res.product.variants.find((v) => v.active);
        setSelectedVariantId(firstActive?.id || '');
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'تعذر تحميل تفاصيل العطر.');
      })
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 lg:grid-cols-12 gap-10 animate-pulse">
        <div className="lg:col-span-6 aspect-[4/3] bg-[#FFFFFF] rounded-[16px]" />
        <div className="lg:col-span-6 space-y-4">
          <div className="h-8 bg-[#FFFFFF] rounded w-2/3" />
          <div className="h-4 bg-[#FFFFFF] rounded w-full" />
          <div className="h-24 bg-[#FFFFFF] rounded w-full" />
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-bold text-[#171717]">{error || 'العطر غير متوفر'}</h1>
        <button
          type="button"
          onClick={() => navigate('/products')}
          className="px-5 py-2.5 rounded-[12px] bg-[#171717] text-[#FFFFFF] text-sm font-semibold"
        >
          العودة إلى الكتالوج
        </button>
      </div>
    );
  }

  const activeVariants = product.variants.filter((v) => v.active);
  const selectedVariant: ProductVariant | undefined =
    activeVariants.find((v) => v.id === selectedVariantId) || activeVariants[0];

  const selectedPrice = selectedVariant
    ? getVariantPrice(selectedVariant, currency, bootstrap?.currencies)
    : 0;
  const stockCount = selectedVariant?.stock ?? 0;
  const images = product.images.length > 0 ? product.images : [];
  const mainImage = images[selectedImageIdx]?.url || images[0]?.url;
  const isFav = wishlist.includes(product.id);
  const category = bootstrap?.categories.find((c) => c.id === product.categoryId);
  const brand = bootstrap?.brands.find((b) => b.id === product.brandId);

  const handleAdd = async () => {
    if (!selectedVariant || stockCount <= 0) return;
    await addToCart(product.id, selectedVariant.id, quantity);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-16">
      {/* Breadcrumb */}
      <nav aria-label="مسار التنقل" className="text-xs text-[#777777] flex items-center gap-2">
        <button type="button" onClick={() => navigate('/')} className="hover:text-[#171717]">
          الرئيسية
        </button>
        <span aria-hidden="true">/</span>
        <button type="button" onClick={() => navigate('/products')} className="hover:text-[#171717]">
          العطور
        </button>
        {category && (
          <>
            <span aria-hidden="true">/</span>
            <button
              type="button"
              onClick={() => navigate(`/products?category=${category.id}`)}
              className="hover:text-[#171717]"
            >
              {category.name}
            </button>
          </>
        )}
        <span aria-hidden="true">/</span>
        <span className="text-[#171717] font-semibold">{product.name}</span>
      </nav>

      {/* Contiguous Purchase Module (Gallery + Details) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        {/* Multi-Image Gallery */}
        <div className="lg:col-span-6 space-y-4">
          <div className="aspect-[4/3] rounded-[16px] overflow-hidden bg-[#FFFFFF] border border-[#171717]/10">
            <SafeImage
              src={mainImage}
              alt={product.name}
              fallbackTitle={product.name}
              className="w-full h-full object-cover"
            />
          </div>
          {images.length > 1 && (
            <div className="flex items-center gap-3 overflow-x-auto pb-1">
              {images.map((img, idx) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setSelectedImageIdx(idx)}
                  className={`w-20 h-20 rounded-[12px] overflow-hidden border-2 shrink-0 transition-colors ${
                    idx === selectedImageIdx ? 'border-[#C5A46D]' : 'border-transparent opacity-70 hover:opacity-100'
                  }`}
                >
                  <SafeImage src={img.url} alt={img.alt || product.name} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Contiguous Purchase Panel */}
        <div className="lg:col-span-6 bg-[#FFFFFF] rounded-[16px] border border-[#171717]/10 p-6 sm:p-8 space-y-6">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#777777]">
              {brand && <span>{brand.name}</span>}
              {brand && category && <span aria-hidden="true">·</span>}
              {category && <span>{category.name}</span>}
              {product.concentration && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{product.concentration}</span>
                </>
              )}
            </div>

            <div className="flex items-start justify-between gap-4">
              <h1 className="text-2xl sm:text-3xl font-bold text-[#171717]">{product.name}</h1>
              <button
                type="button"
                onClick={() => toggleWishlist(product.id)}
                aria-label={isFav ? 'إزالة من المفضلة' : 'إضافة للمفضلة'}
                aria-pressed={isFav}
                className="w-11 h-11 rounded-[12px] border border-[#171717]/15 flex items-center justify-center hover:border-[#C5A46D] shrink-0"
              >
                <Heart className={`w-5 h-5 ${isFav ? 'fill-[#C5A46D] text-[#C5A46D]' : 'text-[#171717]'}`} />
              </button>
            </div>

            {product.rating !== null && (
              <div className="flex items-center gap-1.5 text-sm text-[#171717]">
                <Star className="w-4 h-4 fill-[#C5A46D] text-[#C5A46D]" aria-hidden="true" />
                <span className="font-bold tabular-nums">{product.rating.toFixed(1)}</span>
                <span className="text-xs text-[#777777] tabular-nums">({product.reviewCount} تقييم)</span>
              </div>
            )}
          </div>

          <p className="text-sm text-[#171717]/80 leading-relaxed">{product.description}</p>

          {/* Price & Stock Status */}
          <div className="py-4 border-y border-[#171717]/10 flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="block text-xs text-[#777777]">السعر للحجم المختار</span>
              <span className="text-2xl font-bold text-[#171717] tabular-nums">
                {formatPrice(selectedPrice, currency)}
              </span>
            </div>
            {stockCount > 5 ? (
              <StatusLabel label={`متوفر (${stockCount} عبوة)`} tone="success" />
            ) : stockCount > 0 ? (
              <StatusLabel label={`كمية محدودة (متبقي ${stockCount})`} tone="gold" />
            ) : (
              <StatusLabel label="نفدت الكمية لهذا الحجم" tone="error" />
            )}
          </div>

          {/* Size / Variant Selector */}
          <div className="space-y-2.5">
            <span className="block text-sm font-bold text-[#171717]">اختر الحجم:</span>
            <div className="flex flex-wrap gap-2.5">
              {activeVariants.map((variant) => {
                const isSelected = variant.id === selectedVariant?.id;
                const price = getVariantPrice(variant, currency, bootstrap?.currencies);
                return (
                  <button
                    key={variant.id}
                    type="button"
                    onClick={() => {
                      setSelectedVariantId(variant.id);
                      setQuantity(1);
                    }}
                    className={`px-4 py-2.5 rounded-[12px] border text-right transition-colors ${
                      isSelected
                        ? 'bg-[#171717] text-[#FFFFFF] border-[#171717]'
                        : 'bg-[#F7F4EF] text-[#171717] border-[#171717]/15 hover:border-[#C5A46D]'
                    }`}
                  >
                    <span className="block text-xs font-bold">{variant.sizeLabel}</span>
                    <span
                      className={`block text-[11px] tabular-nums ${
                        isSelected ? 'text-[#C5A46D]' : 'text-[#777777]'
                      }`}
                    >
                      {formatPrice(price, currency)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quantity + Add to Cart */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <div className="inline-flex items-center border border-[#171717]/15 rounded-[12px] bg-[#F7F4EF] h-12">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                disabled={stockCount === 0 || quantity <= 1}
                aria-label="إنقاص الكمية"
                className="w-11 h-full flex items-center justify-center text-[#171717] disabled:opacity-40"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="px-4 text-sm font-bold tabular-nums">{quantity}</span>
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.min(stockCount, q + 1))}
                disabled={stockCount === 0 || quantity >= stockCount}
                aria-label="زيادة الكمية"
                className="w-11 h-full flex items-center justify-center text-[#171717] disabled:opacity-40"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleAdd}
              disabled={stockCount === 0}
              className="flex-1 min-w-[180px] h-12 px-6 rounded-[12px] bg-[#171717] text-[#FFFFFF] text-sm font-bold hover:bg-[#C5A46D] hover:text-[#171717] transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <ShoppingBag className="w-4 h-4" aria-hidden="true" />
              <span>{stockCount > 0 ? 'إضافة إلى السلة' : 'غير متوفر حالياً'}</span>
            </button>
          </div>

          {/* Olfactory Notes Pyramid */}
          {(product.notes.top || product.notes.heart || product.notes.base) && (
            <div className="pt-4 border-t border-[#171717]/10 space-y-3">
              <h2 className="text-sm font-bold text-[#171717]">الهرم العطري والمكونات</h2>
              <dl className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="bg-[#F7F4EF] rounded-[12px] p-3">
                  <dt className="font-bold text-[#A6864E] mb-1">افتتاحية العطر</dt>
                  <dd className="text-[#171717] leading-relaxed">{product.notes.top}</dd>
                </div>
                <div className="bg-[#F7F4EF] rounded-[12px] p-3">
                  <dt className="font-bold text-[#A6864E] mb-1">قلب العطر</dt>
                  <dd className="text-[#171717] leading-relaxed">{product.notes.heart}</dd>
                </div>
                <div className="bg-[#F7F4EF] rounded-[12px] p-3">
                  <dt className="font-bold text-[#A6864E] mb-1">قاعدة العطر</dt>
                  <dd className="text-[#171717] leading-relaxed">{product.notes.base}</dd>
                </div>
              </dl>
            </div>
          )}
        </div>
      </div>

      {/* Suggested Products */}
      {related.length > 0 && (
        <section className="space-y-6 pt-4 border-t border-[#171717]/10">
          <h2 className="text-2xl font-bold text-[#171717]">عطور مقترحة</h2>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
            {related.map((item) => (
              <ProductCard
                key={item.id}
                product={item}
                categoryName={bootstrap?.categories.find((c) => c.id === item.categoryId)?.name}
                brandName={bootstrap?.brands.find((b) => b.id === item.brandId)?.name}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
