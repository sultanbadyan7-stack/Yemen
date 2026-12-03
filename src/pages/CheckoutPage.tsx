import React, { useMemo, useState } from 'react';
import { ArrowLeft, Info } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { apiRequest, formatPrice, getShippingFee } from '../lib/api';
import type { Order } from '../types/store';

export function CheckoutPage() {
  const { bootstrap, cart, currency, clearCart, navigate, showToast } = useStore();

  const regions = bootstrap?.shippingRegions || [];
  const allRates = bootstrap?.shippingRates || [];

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [regionId, setRegionId] = useState(regions[0]?.id || '');
  const [rateId, setRateId] = useState('');
  const [addressDetails, setAddressDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const activeRegionId = regionId || regions[0]?.id || '';

  const availableRates = useMemo(
    () => allRates.filter((r) => r.regionId === activeRegionId),
    [allRates, activeRegionId]
  );

  const selectedRate =
    availableRates.find((r) => r.id === rateId) || availableRates[0] || null;

  const subtotal = cart.reduce((sum, item) => {
    const unit = currency === 'SAR' ? item.unitPriceSAR : item.unitPriceYER;
    return sum + unit * item.quantity;
  }, 0);

  const shippingFee = selectedRate
    ? getShippingFee(selectedRate, currency, bootstrap?.currencies)
    : 0;
  const total = subtotal + shippingFee;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (cart.length === 0) {
      setFormError('سلة المشتريات فارغة.');
      return;
    }
    if (fullName.trim().length < 3) {
      setFormError('يرجى إدخال الاسم الكامل.');
      return;
    }
    const digits = phone.replace(/[^\d]/g, '');
    if (digits.length < 8) {
      setFormError('يرجى إدخال رقم هاتف يمني صحيح للتواصل.');
      return;
    }
    if (!activeRegionId || !selectedRate) {
      setFormError('يرجى اختيار المحافظة والمنطقة.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiRequest<{ order: Order }>('/api/checkout', {
        method: 'POST',
        body: JSON.stringify({
          fullName: fullName.trim(),
          phone: phone.trim(),
          regionId: activeRegionId,
          rateId: selectedRate.id,
          addressDetails: addressDetails.trim(),
          currency,
          items: cart.map((i) => ({
            productId: i.productId,
            variantId: i.variantId,
            quantity: i.quantity,
          })),
        }),
      });
      await clearCart();
      showToast('تم تسجيل الطلب بنجاح، يرجى اختيار وسيلة الدفع المسبق.', 'success');
      navigate(`/orders/${res.order.orderNumber}/payment?token=${encodeURIComponent(res.order.trackingToken)}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر إرسال الطلب.';
      setFormError(msg);
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (cart.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-bold text-[#171717]">لا توجد منتجات لإتمام الطلب</h1>
        <p className="text-sm text-[#777777]">أضف العطور التي ترغب بشرائها إلى السلة أولاً.</p>
        <button
          type="button"
          onClick={() => navigate('/products')}
          className="px-6 py-3 rounded-[12px] bg-[#171717] text-[#FFFFFF] text-sm font-semibold"
        >
          تصفح العطور
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-[#171717]">إتمام الطلب</h1>
        <p className="text-sm text-[#777777] mt-1">
          شراء مباشر دون إنشاء حساب · يتم حفظ الأسعار والعملة المختارة ({currency}) لحظة تأكيد الطلب
        </p>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 bg-[#FFFFFF] rounded-[16px] border border-[#171717]/10 p-6 sm:p-8 space-y-6">
          <h2 className="text-lg font-bold text-[#171717] pb-3 border-b border-[#171717]/10">
            بيانات المستلم وعنوان التوصيل
          </h2>

          {formError && (
            <div
              role="alert"
              className="p-4 rounded-[12px] bg-[#C83C3C]/10 border border-[#C83C3C]/30 text-sm font-semibold text-[#C83C3C]"
            >
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="checkout-name" className="block text-sm font-semibold text-[#171717]">
                الاسم الكامل <span className="text-[#C83C3C]">*</span>
              </label>
              <input
                id="checkout-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="مثال: أحمد محمد الحميري"
                className="w-full px-3.5 py-2.5 text-sm bg-[#F7F4EF] border border-[#171717]/15 rounded-[10px]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="checkout-phone" className="block text-sm font-semibold text-[#171717]">
                رقم الهاتف للتواصل <span className="text-[#C83C3C]">*</span>
              </label>
              <input
                id="checkout-phone"
                type="tel"
                required
                dir="ltr"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="77xxxxxxx"
                className="w-full px-3.5 py-2.5 text-sm bg-[#F7F4EF] border border-[#171717]/15 rounded-[10px] text-right tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="checkout-region" className="block text-sm font-semibold text-[#171717]">
                المحافظة <span className="text-[#C83C3C]">*</span>
              </label>
              <select
                id="checkout-region"
                required
                value={activeRegionId}
                onChange={(e) => {
                  setRegionId(e.target.value);
                  setRateId('');
                }}
                className="w-full px-3.5 py-2.5 text-sm bg-[#F7F4EF] border border-[#171717]/15 rounded-[10px]"
              >
                {regions.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="checkout-area" className="block text-sm font-semibold text-[#171717]">
                المدينة والمنطقة <span className="text-[#C83C3C]">*</span>
              </label>
              <select
                id="checkout-area"
                required
                value={selectedRate?.id || ''}
                onChange={(e) => setRateId(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#F7F4EF] border border-[#171717]/15 rounded-[10px]"
              >
                {availableRates.length === 0 ? (
                  <option value="">لا توجد مناطق مفعلة لهذه المحافظة</option>
                ) : (
                  availableRates.map((rate) => (
                    <option key={rate.id} value={rate.id}>
                      {rate.cityOrArea} ({formatPrice(getShippingFee(rate, currency, bootstrap?.currencies), currency)})
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="checkout-address" className="block text-sm font-semibold text-[#171717]">
              تفاصيل العنوان (اختياري / عند الحاجة)
            </label>
            <textarea
              id="checkout-address"
              rows={3}
              value={addressDetails}
              onChange={(e) => setAddressDetails(e.target.value)}
              placeholder="اسم الشارع، أقرب معلم معروف، أو ملاحظات التوصيل..."
              className="w-full px-3.5 py-2.5 text-sm bg-[#F7F4EF] border border-[#171717]/15 rounded-[10px]"
            />
          </div>

          <div className="p-4 rounded-[12px] bg-[#F7F4EF] border border-[#C5A46D]/35 flex items-start gap-3">
            <Info className="w-5 h-5 text-[#A6864E] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="text-xs text-[#171717] space-y-1 leading-relaxed">
              <p className="font-bold">تنبيه آلية الدفع المعتمدة: الدفع المسبق فقط</p>
              <p className="text-[#777777]">
                لا يتوفر خيار الدفع عند الاستلام. بعد متابعة الدفع ستتمكن من اختيار وسيلة الدفع المفضلة ورفع صورة إثبات التحويل لمراجعتها من الإدارة.
              </p>
            </div>
          </div>
        </div>

        <aside className="lg:col-span-5 bg-[#FFFFFF] rounded-[16px] border border-[#171717]/10 p-6 sm:p-8 space-y-6">
          <h2 className="text-lg font-bold text-[#171717] pb-3 border-b border-[#171717]/10">
            ملخص المنتجات والطلب
          </h2>

          <ul className="space-y-3 divide-y divide-[#171717]/8">
            {cart.map((item) => {
              const unit = currency === 'SAR' ? item.unitPriceSAR : item.unitPriceYER;
              return (
                <li key={item.variantId} className="pt-3 first:pt-0 flex items-center justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <p className="font-semibold text-[#171717] truncate">{item.productName}</p>
                    <p className="text-xs text-[#777777] tabular-nums">
                      {item.sizeLabel} × {item.quantity}
                    </p>
                  </div>
                  <span className="font-bold text-[#171717] tabular-nums shrink-0">
                    {formatPrice(unit * item.quantity, currency)}
                  </span>
                </li>
              );
            })}
          </ul>

          <div className="space-y-2.5 pt-4 border-t border-[#171717]/10 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-[#777777]">المجموع الفرعي</span>
              <span className="font-semibold tabular-nums">{formatPrice(subtotal, currency)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#777777]">
                رسوم التوصيل {selectedRate ? `(${selectedRate.estimatedDays})` : ''}
              </span>
              <span className="font-semibold tabular-nums">{formatPrice(shippingFee, currency)}</span>
            </div>
            <div className="flex items-center justify-between pt-3 border-t border-[#171717]/10">
              <span className="text-base font-bold text-[#171717]">الإجمالي المستحق ({currency})</span>
              <span className="text-xl font-bold text-[#171717] tabular-nums">{formatPrice(total, currency)}</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || !selectedRate}
            className="w-full py-3.5 px-6 rounded-[12px] bg-[#171717] text-[#FFFFFF] text-sm font-bold hover:bg-[#C5A46D] hover:text-[#171717] transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <span>{submitting ? 'جاري تسجيل الطلب...' : 'متابعة الدفع'}</span>
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          </button>
        </aside>
      </form>
    </div>
  );
}
