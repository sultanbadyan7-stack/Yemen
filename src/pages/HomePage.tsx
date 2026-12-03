import { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { ProductCard } from '../components/ProductCard';
import { SafeImage } from '../components/SafeImage';
import { useStore } from '../context/StoreContext';
import { apiRequest } from '../lib/api';
import type { Product } from '../types/store';

export function HomePage() {
  const { bootstrap, currency, navigate } = useStore();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadProducts = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiRequest<{ products: Product[] }>(`/api/products?currency=${currency}`);
      setProducts(data.products);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحميل العطور.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProducts();
  }, [currency]);

  const categories = bootstrap?.categories || [];
  const brands = bootstrap?.brands || [];
  const featuredProducts = products.filter((p) => p.isFeatured).slice(0, 4);
  const offerProducts = products.filter((p) => p.isOffer).slice(0, 4);

  return (
    <div>
      {/* Hero Section */}
      <section className="bg-[#171717] text-[#FFFFFF]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
            <p className="text-xs font-semibold text-[#C5A46D] tracking-wide">
              إصدارات العود والعنبر المختارة · جميع المحافظات اليمنية
            </p>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold leading-tight text-balance">
              فخامة العطر الملكي المصنوع بذائقة يمنية أصيلة
            </h1>
            <p className="text-sm sm:text-base text-[#F7F4EF]/80 max-w-xl leading-relaxed">
              تشكيلة منتقاة من دهن العود المعتق والزعفران واللبان الحضرمي بأحجام متعددة، مع تسعير واضح بالريال اليمني والسعودي وطلب مباشر دون تعقيد.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => navigate('/products')}
                className="px-6 py-3.5 rounded-[12px] bg-[#C5A46D] text-[#171717] text-sm font-bold hover:bg-[#FFFFFF] transition-colors inline-flex items-center gap-2 whitespace-nowrap"
              >
                <span>تسوق العطور الآن</span>
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => navigate('/track')}
                className="px-6 py-3.5 rounded-[12px] border border-[#FFFFFF]/25 text-[#FFFFFF] text-sm font-semibold hover:border-[#C5A46D] hover:text-[#C5A46D] transition-colors whitespace-nowrap"
              >
                تتبع طلبك
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="h-full min-h-[280px] sm:min-h-[360px] rounded-[16px] overflow-hidden border border-[#C5A46D]/25 bg-[#171717]">
              <SafeImage
                src="/src/assets/images/hero_royal_oud_1796290643542.jpg"
                alt="زجاجة عود السلاطين الملكية على الحجر البركاني"
                fallbackTitle="دار سبأ للعطور الملكية"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Categories Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-14">
        <div className="flex items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="text-2xl font-bold text-[#171717]">التصنيفات العطرية</h2>
            <p className="text-sm text-[#777777] mt-1">اختر العائلة العطرية المناسبة لذوقك</p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/categories')}
            className="text-sm font-semibold text-[#A6864E] hover:text-[#171717] transition-colors whitespace-nowrap"
          >
            كل التصنيفات
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => navigate(`/products?category=${cat.id}`)}
              className="group relative aspect-[4/3] rounded-[14px] overflow-hidden border border-[#171717]/10 text-right bg-[#171717]"
            >
              <SafeImage
                src={cat.image}
                alt={cat.name}
                fallbackTitle={cat.name}
                className="w-full h-full object-cover opacity-85 group-hover:scale-105 transition-transform duration-300"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#171717]/85 via-[#171717]/30 to-transparent" />
              <div className="absolute bottom-0 right-0 left-0 p-4">
                <h3 className="text-sm sm:text-base font-bold text-[#FFFFFF]">{cat.name}</h3>
                <p className="text-xs text-[#F7F4EF]/80 line-clamp-1 mt-0.5">{cat.description}</p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Featured Products */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-14">
        <div className="flex items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="text-2xl font-bold text-[#171717]">العطور المميزة</h2>
            <p className="text-sm text-[#777777] mt-1">أكثر التوليفات طلباً بأحجام متنوعة</p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/products')}
            className="text-sm font-semibold text-[#A6864E] hover:text-[#171717] transition-colors whitespace-nowrap"
          >
            عرض الكتالوج الكامل
          </button>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="bg-[#FFFFFF] rounded-[14px] border border-[#171717]/10 p-4 space-y-3 animate-pulse">
                <div className="aspect-[4/3] rounded-[10px] bg-[#F7F4EF]" />
                <div className="h-4 bg-[#F7F4EF] rounded w-2/3" />
                <div className="h-3 bg-[#F7F4EF] rounded w-full" />
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="bg-[#FFFFFF] rounded-[14px] border border-[#C83C3C]/30 p-6 text-center space-y-3">
            <p className="text-sm text-[#C83C3C] font-semibold">{error}</p>
            <button
              type="button"
              onClick={loadProducts}
              className="px-4 py-2 rounded-[10px] bg-[#171717] text-[#FFFFFF] text-xs font-semibold"
            >
              إعادة المحاولة
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
            {featuredProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                categoryName={categories.find((c) => c.id === product.categoryId)?.name}
                brandName={brands.find((b) => b.id === product.brandId)?.name}
              />
            ))}
          </div>
        )}
      </section>

      {/* Store Offers Section */}
      {offerProducts.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-14">
          <div className="bg-[#FFFFFF] rounded-[16px] border border-[#C5A46D]/30 p-6 sm:p-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
              <div>
                <h2 className="text-2xl font-bold text-[#171717]">عروض المتجر المختارة</h2>
                <p className="text-sm text-[#777777] mt-1">
                  مختارات مميزة للمناسبات والهدايا بأسعار معتمدة في النظام
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/products?offer=true')}
                className="text-sm font-semibold text-[#A6864E] hover:text-[#171717] whitespace-nowrap"
              >
                استعراض العروض
              </button>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
              {offerProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  categoryName={product.offerLabel || categories.find((c) => c.id === product.categoryId)?.name}
                  brandName={brands.find((b) => b.id === product.brandId)?.name}
                />
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
