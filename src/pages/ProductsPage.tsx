import { useEffect, useMemo, useState } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { ProductCard } from '../components/ProductCard';
import { useStore } from '../context/StoreContext';
import { apiRequest } from '../lib/api';
import type { Product } from '../types/store';

export function ProductsPage() {
  const { bootstrap, currency, route } = useStore();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const initialParams = useMemo(() => {
    const queryStr = route.includes('?') ? route.split('?')[1] : '';
    return new URLSearchParams(queryStr);
  }, [route]);

  const [search, setSearch] = useState(initialParams.get('q') || '');
  const [categoryFilter, setCategoryFilter] = useState(initialParams.get('category') || '');
  const [brandFilter, setBrandFilter] = useState(initialParams.get('brand') || '');
  const [offerOnly, setOfferOnly] = useState(initialParams.get('offer') === 'true');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [sort, setSort] = useState('featured');

  useEffect(() => {
    setCategoryFilter(initialParams.get('category') || '');
    setOfferOnly(initialParams.get('offer') === 'true');
    if (initialParams.get('q')) setSearch(initialParams.get('q') || '');
  }, [initialParams]);

  const fetchProducts = async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams();
      qs.set('currency', currency);
      if (search.trim()) qs.set('q', search.trim());
      if (categoryFilter) qs.set('category', categoryFilter);
      if (brandFilter) qs.set('brand', brandFilter);
      if (offerOnly) qs.set('offer', 'true');
      if (minPrice) qs.set('minPrice', minPrice);
      if (maxPrice) qs.set('maxPrice', maxPrice);
      if (sort) qs.set('sort', sort);

      const data = await apiRequest<{ products: Product[] }>(`/api/products?${qs.toString()}`);
      setProducts(data.products);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحميل المنتجات.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchProducts();
    }, 150);
    return () => clearTimeout(timer);
  }, [search, categoryFilter, brandFilter, offerOnly, minPrice, maxPrice, sort, currency]);

  const categories = bootstrap?.categories || [];
  const brands = bootstrap?.brands || [];

  const resetFilters = () => {
    setSearch('');
    setCategoryFilter('');
    setBrandFilter('');
    setOfferOnly(false);
    setMinPrice('');
    setMaxPrice('');
    setSort('featured');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-[#171717]">كتالوج العطور</h1>
          <p className="text-sm text-[#777777] mt-1">
            ابحث وصفِّ العطور حسب النوع والعلامة التجارية والسعر بعملة ({currency === 'SAR' ? 'الريال السعودي' : 'الريال اليمني'})
          </p>
        </div>
        <span className="text-xs font-semibold text-[#777777] tabular-nums">
          عدد النتائج: {products.length}
        </span>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-[#FFFFFF] rounded-[14px] border border-[#171717]/10 p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-4 relative">
            <label htmlFor="catalog-search" className="sr-only">
              ابحث عن عطر
            </label>
            <Search className="w-4 h-4 text-[#777777] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="catalog-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث باسم العطر أو المكونات..."
              className="w-full pr-10 pl-3 py-2.5 text-sm bg-[#F7F4EF] border border-[#171717]/12 rounded-[10px] text-[#171717] placeholder:text-[#777777]"
            />
          </div>

          <div className="md:col-span-3">
            <label htmlFor="filter-category" className="sr-only">
              التصنيف
            </label>
            <select
              id="filter-category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full px-3 py-2.5 text-sm bg-[#F7F4EF] border border-[#171717]/12 rounded-[10px] text-[#171717]"
            >
              <option value="">جميع التصنيفات</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <label htmlFor="filter-brand" className="sr-only">
              العلامة التجارية
            </label>
            <select
              id="filter-brand"
              value={brandFilter}
              onChange={(e) => setBrandFilter(e.target.value)}
              className="w-full px-3 py-2.5 text-sm bg-[#F7F4EF] border border-[#171717]/12 rounded-[10px] text-[#171717]"
            >
              <option value="">جميع العلامات التجارية</option>
              {brands.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="filter-sort" className="sr-only">
              ترتيب حسب
            </label>
            <select
              id="filter-sort"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="w-full px-3 py-2.5 text-sm bg-[#F7F4EF] border border-[#171717]/12 rounded-[10px] text-[#171717]"
            >
              <option value="featured">الأكثر تميزاً</option>
              <option value="price_asc">السعر: من الأقل</option>
              <option value="price_desc">السعر: من الأعلى</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#171717]/8">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 text-xs text-[#777777]">
              <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
              <span>نطاق السعر ({currency}):</span>
            </div>
            <input
              type="number"
              min={0}
              value={minPrice}
              onChange={(e) => setMinPrice(e.target.value)}
              placeholder="من"
              aria-label="الحد الأدنى للسعر"
              className="w-24 px-2.5 py-1.5 text-xs bg-[#F7F4EF] border border-[#171717]/12 rounded-[10px] tabular-nums"
            />
            <span className="text-xs text-[#777777]">—</span>
            <input
              type="number"
              min={0}
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              placeholder="إلى"
              aria-label="الحد الأعلى للسعر"
              className="w-24 px-2.5 py-1.5 text-xs bg-[#F7F4EF] border border-[#171717]/12 rounded-[10px] tabular-nums"
            />
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#171717] cursor-pointer">
              <input
                type="checkbox"
                checked={offerOnly}
                onChange={(e) => setOfferOnly(e.target.checked)}
                className="rounded border-[#171717]/30 accent-[#C5A46D]"
              />
              <span>العروض فقط</span>
            </label>
          </div>

          {(search || categoryFilter || brandFilter || offerOnly || minPrice || maxPrice) && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#C83C3C] hover:underline"
            >
              <X className="w-3.5 h-3.5" />
              <span>إعادة تعيين التصفية</span>
            </button>
          )}
        </div>
      </div>

      {/* Results Grid */}
      {loading ? (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="bg-[#FFFFFF] rounded-[14px] border border-[#171717]/10 p-4 space-y-3 animate-pulse">
              <div className="aspect-[4/3] rounded-[10px] bg-[#F7F4EF]" />
              <div className="h-4 bg-[#F7F4EF] rounded w-2/3" />
              <div className="h-3 bg-[#F7F4EF] rounded w-full" />
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="bg-[#FFFFFF] rounded-[14px] border border-[#C83C3C]/30 p-8 text-center space-y-3">
          <p className="text-sm font-semibold text-[#C83C3C]">{error}</p>
          <button
            type="button"
            onClick={fetchProducts}
            className="px-5 py-2.5 rounded-[10px] bg-[#171717] text-[#FFFFFF] text-xs font-semibold"
          >
            إعادة المحاولة
          </button>
        </div>
      ) : products.length === 0 ? (
        <div className="bg-[#FFFFFF] rounded-[14px] border border-[#171717]/10 p-12 text-center space-y-4">
          <p className="text-base font-bold text-[#171717]">لا توجد عطور مطابقة لخيارات البحث الحالية</p>
          <p className="text-sm text-[#777777]">جرّب تغيير كلمات البحث أو مسح فلاتر التصنيف والسعر.</p>
          <button
            type="button"
            onClick={resetFilters}
            className="px-5 py-2.5 rounded-[12px] bg-[#171717] text-[#FFFFFF] text-sm font-semibold hover:bg-[#C5A46D] hover:text-[#171717] transition-colors"
          >
            عرض جميع العطور
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
          {products.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              categoryName={categories.find((c) => c.id === product.categoryId)?.name}
              brandName={brands.find((b) => b.id === product.brandId)?.name}
            />
          ))}
        </div>
      )}
    </div>
  );
}
