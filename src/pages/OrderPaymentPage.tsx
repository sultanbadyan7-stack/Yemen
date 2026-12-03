import { useEffect, useState } from 'react';
import { ArrowLeft, Building2, Check, Copy, Landmark, Wallet } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { apiRequest, formatPrice } from '../lib/api';
import type { Order, PaymentMethod } from '../types/store';

export function OrderPaymentPage({ orderNumber, token }: { orderNumber: string; token: string }) {
  const { bootstrap, navigate, showToast } = useStore();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedMethodId, setSelectedMethodId] = useState<string>('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const paymentMethods = bootstrap?.paymentMethods || [];

  useEffect(() => {
    setLoading(true);
    apiRequest<{ order: Order }>(
      `/api/orders/${encodeURIComponent(orderNumber)}?token=${encodeURIComponent(token)}`
    )
      .then((res) => {
        setOrder(res.order);
        setSelectedMethodId(res.order.selectedPaymentMethodId || paymentMethods[0]?.id || '');
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'تعذر تحميل بيانات الطلب.');
      })
      .finally(() => setLoading(false));
  }, [orderNumber, token, paymentMethods.length]);

  const effectiveMethodId = selectedMethodId || paymentMethods[0]?.id || '';
  const selectedMethod: PaymentMethod | undefined = paymentMethods.find((m) => m.id === effectiveMethodId);

  const handleCopy = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      showToast('تم نسخ رقم الحساب.', 'success');
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      showToast('تعذر النسخ التلقائي، يرجى النسخ يدوياً.', 'info');
    }
  };

  const handleContinue = async () => {
    if (!order || !selectedMethod) return;
    setSaving(true);
    try {
      await apiRequest(`/api/orders/${encodeURIComponent(order.orderNumber)}/select-payment`, {
        method: 'POST',
        body: JSON.stringify({
          paymentMethodId: selectedMethod.id,
          token: order.trackingToken,
        }),
      });
      navigate(
        `/orders/${encodeURIComponent(order.orderNumber)}/proof?token=${encodeURIComponent(order.trackingToken)}&method=${encodeURIComponent(selectedMethod.id)}`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'حدث خطأ.', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12 space-y-4 animate-pulse">
        <div className="h-10 bg-[#FFFFFF] rounded w-1/2" />
        <div className="h-64 bg-[#FFFFFF] rounded-[16px]" />
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-bold text-[#C83C3C]">{error || 'الطلب غير موجود'}</h1>
        <button
          type="button"
          onClick={() => navigate('/track')}
          className="px-5 py-2.5 rounded-[12px] bg-[#171717] text-[#FFFFFF] text-sm font-semibold"
        >
          الذهاب إلى تتبع الطلب
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#A6864E] tabular-nums">
            طلب رقم: {order.orderNumber}
          </p>
          <h1 className="text-3xl font-bold text-[#171717] mt-1">اختيار وسيلة الدفع المسبق</h1>
          <p className="text-sm text-[#777777] mt-1">
            اختر وسيلة التحويل المناسبة وقم بتحويل المبلغ الإجمالي ثم ارفع صورة إثبات التحويل.
          </p>
        </div>
        <div className="bg-[#FFFFFF] rounded-[12px] border border-[#171717]/10 px-5 py-3 text-left">
          <span className="block text-xs text-[#777777]">المبلغ المطلوب تحويله</span>
          <span className="text-xl font-bold text-[#171717] tabular-nums">
            {formatPrice(order.total, order.currency)}
          </span>
        </div>
      </div>

      {paymentMethods.length === 0 ? (
        <div className="bg-[#FFFFFF] rounded-[16px] border border-[#C83C3C]/30 p-8 text-center">
          <p className="text-sm font-semibold text-[#C83C3C]">
            لا توجد وسائل دفع مفعّلة حالياً من الإدارة. يرجى التواصل مع خدمة العملاء.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {paymentMethods.map((method) => {
            const isSelected = method.id === effectiveMethodId;
            const Icon =
              method.type === 'wallet' ? Wallet : method.type === 'exchange' ? Building2 : Landmark;

            return (
              <div
                key={method.id}
                onClick={() => setSelectedMethodId(method.id)}
                role="radio"
                aria-checked={isSelected}
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedMethodId(method.id);
                  }
                }}
                className={`cursor-pointer rounded-[16px] border p-5 sm:p-6 transition-colors ${
                  isSelected
                    ? 'bg-[#FFFFFF] border-[#C5A46D] ring-1 ring-[#C5A46D]'
                    : 'bg-[#FFFFFF] border-[#171717]/10 hover:border-[#171717]/30'
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3.5">
                    <div
                      className={`w-11 h-11 rounded-[12px] flex items-center justify-center shrink-0 ${
                        isSelected ? 'bg-[#171717] text-[#C5A46D]' : 'bg-[#F7F4EF] text-[#171717]'
                      }`}
                    >
                      <Icon className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div className="space-y-1">
                      <h2 className="text-base font-bold text-[#171717]">{method.name}</h2>
                      <p className="text-xs text-[#777777]">اسم الحساب: {method.accountName}</p>
                    </div>
                  </div>
                  <span
                    className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 mt-1 ${
                      isSelected ? 'border-[#C5A46D] bg-[#C5A46D]' : 'border-[#171717]/25'
                    }`}
                  >
                    {isSelected && <Check className="w-3 h-3 text-[#171717]" />}
                  </span>
                </div>

                {isSelected && (
                  <div className="mt-5 pt-4 border-t border-[#171717]/10 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3 bg-[#F7F4EF] rounded-[12px] p-3.5">
                      <div>
                        <span className="block text-xs text-[#777777]">بيانات الحساب / الرقم</span>
                        <span className="text-sm font-bold text-[#171717] tabular-nums" dir="ltr">
                          {method.accountNumber}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleCopy(method.accountNumber, method.id);
                        }}
                        className="px-3 py-2 rounded-[10px] bg-[#FFFFFF] border border-[#171717]/15 text-xs font-semibold inline-flex items-center gap-1.5 hover:border-[#C5A46D]"
                      >
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{copiedId === method.id ? 'تم النسخ' : 'نسخ'}</span>
                      </button>
                    </div>
                    {method.instructions && (
                      <p className="text-xs text-[#777777] leading-relaxed">{method.instructions}</p>
                    )}
                  </div>
                )}
              </div>
            );
          })}

          <div className="pt-4 flex flex-wrap items-center justify-between gap-4">
            <p className="text-xs text-[#777777]">
              ملاحظة: لا يتوفر الدفع عند الاستلام. لن يتم تجهيز الطلب قبل اعتماد إثبات التحويل إدارياً.
            </p>
            <button
              type="button"
              disabled={!selectedMethod || saving}
              onClick={handleContinue}
              className="px-6 py-3.5 rounded-[12px] bg-[#171717] text-[#FFFFFF] text-sm font-bold hover:bg-[#C5A46D] hover:text-[#171717] transition-colors inline-flex items-center gap-2 disabled:opacity-50"
            >
              <span>{saving ? 'جاري المتابعة...' : 'الانتقال لرفع إثبات التحويل'}</span>
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
