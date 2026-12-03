import { ArrowLeft, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { SafeImage } from '../components/SafeImage';
import { useStore } from '../context/StoreContext';
import { formatPrice } from '../lib/api';

export function CartPage() {
  const { cart, currency, updateCartQuantity, removeFromCart, navigate } = useStore();

  const subtotal = cart.reduce((sum, item) => {
    const unit = currency === 'SAR' ? item.unitPriceSAR : item.unitPriceYER;
    return sum + unit * item.quantity;
  }, 0);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-[#171717]">سلة المشتريات</h1>
        <p className="text-sm text-[#777777] mt-1">مراجعة العطور والأحجام المختارة قبل إتمام الطلب</p>
      </div>

      {cart.length === 0 ? (
        <div className="bg-[#FFFFFF] rounded-[16px] border border-[#171717]/10 p-12 text-center space-y-4">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-[#F7F4EF] flex items-center justify-center text-[#C5A46D]">
            <ShoppingBag className="w-7 h-7" aria-hidden="true" />
          </div>
          <h2 className="text-xl font-bold text-[#171717]">سلة المشتريات فارغة</h2>
          <p className="text-sm text-[#777777] max-w-md mx-auto">
            لم تقم بإضافة أي عطر حتى الآن. يمكنك استعراض العطور واختيار الحجم المناسب لك.
          </p>
          <button
            type="button"
            onClick={() => navigate('/products')}
            className="px-6 py-3 rounded-[12px] bg-[#171717] text-[#FFFFFF] text-sm font-semibold hover:bg-[#C5A46D] hover:text-[#171717] transition-colors"
          >
            الانتقال إلى كتالوج العطور
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-8 bg-[#FFFFFF] rounded-[16px] border border-[#171717]/10 divide-y divide-[#171717]/10">
            {cart.map((item) => {
              const unitPrice = currency === 'SAR' ? item.unitPriceSAR : item.unitPriceYER;
              return (
                <div key={item.variantId} className="p-4 sm:p-6 flex flex-col sm:flex-row gap-4 sm:items-center">
                  <button
                    type="button"
                    onClick={() => navigate(`/products/${item.productSlug}`)}
                    className="w-24 h-24 rounded-[12px] overflow-hidden bg-[#F7F4EF] shrink-0"
                  >
                    <SafeImage src={item.image} alt={item.productName} className="w-full h-full object-cover" />
                  </button>

                  <div className="flex-1 min-w-0 space-y-1">
                    <button
                      type="button"
                      onClick={() => navigate(`/products/${item.productSlug}`)}
                      className="text-base font-bold text-[#171717] hover:text-[#A6864E] text-right"
                    >
                      {item.productName}
                    </button>
                    <p className="text-xs text-[#777777]">الحجم المختار: {item.sizeLabel}</p>
                    <p className="text-sm font-semibold text-[#171717] tabular-nums">
                      سعر الوحدة: {formatPrice(unitPrice, currency)}
                    </p>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-4">
                    <div className="inline-flex items-center border border-[#171717]/15 rounded-[10px] bg-[#F7F4EF]">
                      <button
                        type="button"
                        onClick={() => updateCartQuantity(item.variantId, item.quantity - 1)}
                        aria-label="إنقاص الكمية"
                        className="w-9 h-9 flex items-center justify-center"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className="px-3 text-sm font-bold tabular-nums">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => updateCartQuantity(item.variantId, item.quantity + 1)}
                        disabled={item.quantity >= item.maxStock}
                        aria-label="زيادة الكمية"
                        className="w-9 h-9 flex items-center justify-center disabled:opacity-40"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="text-left min-w-[96px]">
                      <span className="block text-xs text-[#777777]">الإجمالي</span>
                      <span className="text-sm font-bold text-[#171717] tabular-nums">
                        {formatPrice(unitPrice * item.quantity, currency)}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeFromCart(item.variantId)}
                      aria-label={`حذف ${item.productName}`}
                      className="p-2 text-[#777777] hover:text-[#C83C3C] transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <aside className="lg:col-span-4 bg-[#FFFFFF] rounded-[16px] border border-[#171717]/10 p-6 space-y-5">
            <h2 className="text-lg font-bold text-[#171717]">ملخص السلة</h2>
            <div className="space-y-3 text-sm border-y border-[#171717]/10 py-4">
              <div className="flex items-center justify-between">
                <span className="text-[#777777]">عدد الأصناف</span>
                <span className="font-semibold tabular-nums">{cart.length}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#777777]">إجمالي المنتجات</span>
                <span className="text-lg font-bold text-[#171717] tabular-nums">
                  {formatPrice(subtotal, currency)}
                </span>
              </div>
            </div>
            <p className="text-xs text-[#777777] leading-relaxed">
              لا يتطلب إتمام الشراء إنشاء حساب. ستُحتسب رسوم التوصيل حسب المحافظة والمنطقة في الخطوة التالية.
            </p>
            <button
              type="button"
              onClick={() => navigate('/checkout')}
              className="w-full py-3.5 px-5 rounded-[12px] bg-[#171717] text-[#FFFFFF] text-sm font-bold hover:bg-[#C5A46D] hover:text-[#171717] transition-colors inline-flex items-center justify-center gap-2"
            >
              <span>متابعة إتمام الطلب</span>
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            </button>
          </aside>
        </div>
      )}
    </div>
  );
}
