import { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { SafeImage } from '../components/SafeImage';
import { useStore } from '../context/StoreContext';
import { apiRequest } from '../lib/api';
import type { Category } from '../types/store';

interface CategoryWithCount extends Category {
  productCount: number;
}

export function CategoriesPage() {
  const { navigate } = useStore();
  const [categories, setCategories] = useState<CategoryWithCount[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest<{ categories: CategoryWithCount[] }>('/api/categories')
      .then((res) => setCategories(res.categories))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-[#171717]">تصنيفات العطور</h1>
        <p className="text-sm text-[#777777] mt-1">
          استعرض المجموعات العطرية المصنفة حسب الطابع والمكونات الأساسية
        </p>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-56 bg-[#FFFFFF] rounded-[16px] border border-[#171717]/10 animate-pulse" />
          ))}
        </div>
      ) : categories.length === 0 ? (
        <div className="bg-[#FFFFFF] rounded-[16px] border border-[#171717]/10 p-12 text-center">
          <p className="text-sm text-[#777777]">لا توجد تصنيفات مفعّلة حالياً.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => navigate(`/products?category=${cat.id}`)}
              className="group bg-[#FFFFFF] rounded-[16px] border border-[#171717]/10 overflow-hidden grid grid-cols-1 sm:grid-cols-12 text-right hover:border-[#C5A46D] transition-colors"
            >
              <div className="sm:col-span-5 aspect-[4/3] sm:aspect-auto bg-[#F7F4EF] overflow-hidden">
                <SafeImage
                  src={cat.image}
                  alt={cat.name}
                  fallbackTitle={cat.name}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
              </div>
              <div className="sm:col-span-7 p-6 flex flex-col justify-between gap-4">
                <div>
                  <span className="text-xs font-semibold text-[#A6864E] tabular-nums">
                    {cat.productCount} عطر متوفر
                  </span>
                  <h2 className="text-xl font-bold text-[#171717] mt-1">{cat.name}</h2>
                  <p className="text-sm text-[#777777] mt-2 leading-relaxed">{cat.description}</p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#171717] group-hover:text-[#A6864E] transition-colors">
                  <span>تصفح المجموعة</span>
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                </span>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
