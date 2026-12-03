import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatPrice } from '../lib/api';
import { SafeImage } from './SafeImage';

export function CartDrawer() {
  const {
    cart,
    cartDrawerOpen,
    setCartDrawerOpen,
    currency,
    updateCartQuantity,
    removeFromCart,
    navigate,
  } = useStore();

  if (!cartDrawerOpen) return null;

  const subtotal = cart.reduce((sum, item) => {
    const unit = currency === 'SAR' ? item.unitPriceSAR : item.unitPriceYER;
    return sum + unit * item.quantity;
  }, 0);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#171717]/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="سلة المشتريات"
    >
      <div
        className="flex-1"
        onClick={() => setCartDrawerOpen(false)}
        aria-hidden="true"
      />
      <aside className="w-full max-w-md bg-[#FFFFFF] h-full flex flex-col border-r border-[#171717]/10 shadow-2xl">
        <div className="px-6 py-4 border-b border-[#171717]/10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-[#C5A46D]" aria-hidden="true" />
            <h2 className="text-lg font-bold text-[#171717]">سلة المشتريات</h2>
            <span className="text-xs text-[#777777] tabular-nums">({cart.length})</span>
          </div>
          <button
            type="button"
            onClick={() => setCartDrawerOpen(false)}
            className="w-10 h-10 rounded-[10px] flex items-center justify-center text-[#171717] hover:bg-[#F7F4EF] transition-colors"
            aria-label="إغلاق سلة المشتريات"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {cart.length === 0 ? (
            <div className="py-16 text-center space-y-4">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-[#F7F4EF] flex items-center justify-center text-[#C5A46D]">
                <ShoppingBag className="w-6 h-6" aria-hidden="true" />
              </div>
              <p className="text-base font-semibold text-[#171717]">سلتك فارغة حالياً</p>
              <p className="text-sm text-[#777777]">تصفح مجموعتنا المختارة من العطور والعود لاختيار حجمك المفضل.</p>
              <button
                type="button"
                onClick={() => {
                  setCartDrawerOpen(false);
                  navigate('/products');
                }}
                className="px-5 py-2.5 bg-[#171717] text-[#FFFFFF] text-sm font-semibold rounded-[12px] hover:bg-[#C5A46D] hover:text-[#171717] transition-colors"
              >
                استعراض العطور
              </button>
            </div>
          ) : (
            cart.map((item) => {
              const unitPrice = currency === 'SAR' ? item.unitPriceSAR : item.unitPriceYER;
              return (
                <div
                  key={item.variantId}
                  className="flex gap-4 pb-4 border-b border-[#171717]/8 last:border-b-0"
                >
                  <div className="w-20 h-20 rounded-[12px] overflow-hidden bg-[#F7F4EF] shrink-0">
                    <SafeImage
                      src={item.image}
                      alt={item.productName}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setCartDrawerOpen(false);
                          navigate(`/products/${item.productSlug}`);
                        }}
                        className="text-right font-bold text-sm text-[#171717] hover:text-[#A6864E] truncate"
                      >
                        {item.productName}
                      </button>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.variantId)}
                        aria-label={`حذف ${item.productName}`}
                        className="text-[#777777] hover:text-[#C83C3C] p-1 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <p className="text-xs text-[#777777] mt-0.5">الحجم: {item.sizeLabel}</p>
                    <div className="mt-3 flex items-center justify-between">
                      <div className="inline-flex items-center border border-[#171717]/15 rounded-[10px] bg-[#F7F4EF]">
                        <button
                          type="button"
                          onClick={() => updateCartQuantity(item.variantId, item.quantity - 1)}
                          aria-label="إنقاص الكمية"
                          className="w-8 h-8 flex items-center justify-center text-[#171717] hover:text-[#A6864E]"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="px-2.5 text-xs font-bold tabular-nums">{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() => updateCartQuantity(item.variantId, item.quantity + 1)}
                          disabled={item.quantity >= item.maxStock}
                          aria-label="زيادة الكمية"
                          className="w-8 h-8 flex items-center justify-center text-[#171717] hover:text-[#A6864E] disabled:opacity-40"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <span className="text-sm font-bold text-[#171717] tabular-nums">
                        {formatPrice(unitPrice * item.quantity, currency)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {cart.length > 0 && (
          <div className="p-6 border-t border-[#171717]/10 bg-[#F7F4EF]/60 space-y-4">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#777777]">المجموع الفرعي للمنتجات</span>
              <span className="text-base font-bold text-[#171717] tabular-nums">
                {formatPrice(subtotal, currency)}
              </span>
            </div>
            <p className="text-xs text-[#777777]">
              تُحسب رسوم التوصيل حسب المحافظة والمنطقة في صفحة إتمام الطلب. الدفع المسبق فقط.
            </p>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setCartDrawerOpen(false);
                  navigate('/cart');
                }}
                className="py-3 px-4 rounded-[12px] border border-[#171717]/20 bg-[#FFFFFF] text-[#171717] text-sm font-semibold hover:border-[#171717] transition-colors"
              >
                عرض السلة
              </button>
              <button
                type="button"
                onClick={() => {
                  setCartDrawerOpen(false);
                  navigate('/checkout');
                }}
                className="py-3 px-4 rounded-[12px] bg-[#171717] text-[#FFFFFF] text-sm font-semibold hover:bg-[#C5A46D] hover:text-[#171717] transition-colors"
              >
                إتمام الطلب
              </button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
