import { useEffect, useState } from 'react';
import { CheckCircle2, Copy } from 'lucide-react';
import { StatusLabel } from '../components/StatusBadge';
import { useStore } from '../context/StoreContext';
import {
  ORDER_STATUS_META,
  PAYMENT_STATUS_META,
  apiRequest,
  formatPrice,
} from '../lib/api';
import type { Order } from '../types/store';

export function OrderConfirmationPage({ orderNumber, token }: { orderNumber: string; token: string }) {
  const { navigate, showToast } = useStore();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest<{ order: Order }>(
      `/api/orders/${encodeURIComponent(orderNumber)}?token=${encodeURIComponent(token)}`
    )
      .then((res) => setOrder(res.order))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [orderNumber, token]);

  const handleCopyOrder = async () => {
    try {
      await navigator.clipboard.writeText(orderNumber);
      showToast('تم نسخ رقم الطلب.', 'success');
    } catch {
      // ignore
    }
  };

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <div className="h-48 bg-[#FFFFFF] rounded-[16px] animate-pulse" />
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
      <div className="bg-[#FFFFFF] rounded-[16px] border border-[#171717]/10 p-6 sm:p-10 text-center space-y-6">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-[#25834B]/10 text-[#25834B] flex items-center justify-center">
          <CheckCircle2 className="w-8 h-8" aria-hidden="true" />
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl sm:text-3xl font-bold text-[#171717]">تم إرسال طلبك بنجاح</h1>
          <p className="text-sm text-[#777777] max-w-lg mx-auto leading-relaxed">
            تم استلام إثبات التحويل بنجاح. سيقوم فريق الإدارة بمراجعة الإثبات واعتماد الدفع قبل البدء في تجهيز وشحن طلبك.
          </p>
        </div>

        <div className="bg-[#F7F4EF] rounded-[14px] p-5 inline-flex flex-wrap items-center justify-center gap-4">
          <div className="text-right">
            <span className="block text-xs text-[#777777]">رقم الطلب للمتابعة</span>
            <span className="text-xl font-bold text-[#171717] tabular-nums">{orderNumber}</span>
          </div>
          <button
            type="button"
            onClick={handleCopyOrder}
            className="px-3 py-2 rounded-[10px] bg-[#FFFFFF] border border-[#171717]/15 text-xs font-semibold inline-flex items-center gap-1.5 hover:border-[#C5A46D]"
          >
            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
            <span>نسخ الرقم</span>
          </button>
        </div>

        {order && (
          <div className="border-t border-[#171717]/10 pt-6 text-right space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <StatusLabel
                  label={ORDER_STATUS_META[order.orderStatus].label}
                  tone={ORDER_STATUS_META[order.orderStatus].tone}
                />
                <StatusLabel
                  label={PAYMENT_STATUS_META[order.paymentStatus].label}
                  tone={PAYMENT_STATUS_META[order.paymentStatus].tone}
                />
              </div>
              <span className="text-base font-bold text-[#171717] tabular-nums">
                الإجمالي: {formatPrice(order.total, order.currency)}
              </span>
            </div>

            <div className="text-xs text-[#777777] space-y-1">
              <p>
                العميل: <strong className="text-[#171717]">{order.customer.fullName}</strong> ·{' '}
                {order.customer.regionName} — {order.customer.cityOrArea}
              </p>
              <p>احتفظ برقم الطلب ورقم الهاتف لمتابعة حالة الدفع والشحن في أي وقت.</p>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() =>
              navigate(`/track?order=${encodeURIComponent(orderNumber)}&token=${encodeURIComponent(token)}`)
            }
            className="px-6 py-3 rounded-[12px] bg-[#171717] text-[#FFFFFF] text-sm font-bold hover:bg-[#C5A46D] hover:text-[#171717] transition-colors"
          >
            تتبع حالة الطلب الآن
          </button>
          <button
            type="button"
            onClick={() => navigate('/products')}
            className="px-6 py-3 rounded-[12px] border border-[#171717]/15 text-sm font-semibold text-[#171717] hover:bg-[#F7F4EF]"
          >
            متابعة التسوق
          </button>
        </div>
      </div>
    </div>
  );
}
