import { Heart } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatPrice, getVariantPrice } from '../lib/api';
import type { Product } from '../types/store';
import { SafeImage } from './SafeImage';

interface ProductCardProps {
  product: Product;
  categoryName?: string;
  brandName?: string;
}

export function ProductCard({ product, categoryName, brandName }: ProductCardProps) {
  const { currency, bootstrap, wishlist, toggleWishlist, navigate } = useStore();

  const activeVariants = product.variants.filter((v) => v.active);
  const prices = activeVariants.map((v) => getVariantPrice(v, currency, bootstrap?.currencies));
  const minPrice = prices.length > 0 ? Math.min(...prices) : 0;
  const totalStock = activeVariants.reduce((sum, v) => sum + v.stock, 0);
  const primaryImage = product.images.find((i) => i.isPrimary)?.url || product.images[0]?.url;
  const isFav = wishlist.includes(product.id);

  return (
    <article className="group bg-[#FFFFFF] rounded-[14px] border border-[#171717]/10 overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <div className="relative aspect-[4/3] bg-[#F7F4EF] overflow-hidden">
        <button
          type="button"
          onClick={() => navigate(`/products/${product.slug}`)}
          className="w-full h-full block text-right focus-visible:outline-none"
          aria-label={`عرض تفاصيل ${product.name}`}
        >
          <SafeImage
            src={primaryImage}
            alt={product.name}
            fallbackTitle={product.name}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            toggleWishlist(product.id);
          }}
          aria-label={isFav ? `إزالة ${product.name} من المفضلة` : `إضافة ${product.name} إلى المفضلة`}
          aria-pressed={isFav}
          className="absolute top-3 left-3 w-10 h-10 rounded-[10px] bg-[#FFFFFF]/90 backdrop-blur-sm border border-[#171717]/10 flex items-center justify-center text-[#171717] hover:border-[#C5A46D] transition-colors"
        >
          <Heart
            className={`w-4 h-4 ${isFav ? 'fill-[#C5A46D] text-[#C5A46D]' : 'text-[#171717]/70'}`}
            aria-hidden="true"
          />
        </button>
      </div>

      <div className="p-4 flex flex-col flex-1 justify-between gap-3">
        <div>
          <div className="flex items-center gap-1.5 text-xs text-[#777777] mb-1.5 truncate">
            {brandName && <span className="truncate">{brandName}</span>}
            {brandName && categoryName && <span aria-hidden="true">·</span>}
            {categoryName && <span className="truncate">{categoryName}</span>}
          </div>

          <button
            type="button"
            onClick={() => navigate(`/products/${product.slug}`)}
            className="text-right w-full group-hover:text-[#A6864E] transition-colors"
          >
            <h3 className="text-base font-bold text-[#171717] leading-snug line-clamp-1">
              {product.name}
            </h3>
          </button>

          <p className="text-xs text-[#777777] mt-1 line-clamp-2 leading-relaxed">
            {product.shortDescription}
          </p>
        </div>

        <div className="pt-3 border-t border-[#171717]/8 flex items-center justify-between gap-2">
          <div>
            <span className="block text-[11px] text-[#777777]">
              {activeVariants.length > 1 ? 'يبدأ من' : activeVariants[0]?.sizeLabel || 'السعر'}
            </span>
            <span className="text-sm sm:text-base font-bold text-[#171717] tabular-nums">
              {formatPrice(minPrice, currency)}
            </span>
          </div>

          <button
            type="button"
            onClick={() => navigate(`/products/${product.slug}`)}
            disabled={totalStock === 0}
            className={`px-3.5 py-2 text-xs font-semibold rounded-[10px] whitespace-nowrap shrink-0 transition-colors ${
              totalStock > 0
                ? 'bg-[#171717] text-[#FFFFFF] hover:bg-[#C5A46D] hover:text-[#171717]'
                : 'bg-[#F7F4EF] text-[#777777] cursor-not-allowed'
            }`}
          >
            {totalStock > 0 ? 'اختيار الحجم' : 'نفدت الكمية'}
          </button>
        </div>
      </div>
    </article>
  );
}
