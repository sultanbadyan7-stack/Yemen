import React, { useEffect, useState } from 'react';
import { PackageCheck, Search, Truck } from 'lucide-react';
import { StatusLabel } from '../components/StatusBadge';
import { useStore } from '../context/StoreContext';
import {
  ORDER_STATUS_META,
  PAYMENT_STATUS_META,
  apiRequest,
  formatDateTimeAr,
  formatPrice,
} from '../lib/api';
import type { Order, OrderStatus } from '../types/store';

const PIPELINE_STEPS: Array<{ key: OrderStatus; label: string }> = [
  { key: 'awaiting_payment', label: 'استلام الطلب وبانتظار الدفع' },
  { key: 'processing', label: 'اعتماد الدفع وقيد التجهيز' },
  { key: 'shipped', label: 'تم الشحن' },
  { key: 'delivered', label: 'تم التسليم' },
];

export function TrackOrderPage() {
  const { route, navigate } = useStore();
  const params = new URLSearchParams(route.includes('?') ? route.split('?')[1] : '');

  const [orderInput, setOrderInput] = useState(params.get('order') || '');
  const [phoneInput, setPhoneInput] = useState('');
  const [tokenParam, setTokenParam] = useState(params.get('token') || '');
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchOrder = async (ordNum: string, opts: { token?: string; phone?: string }) => {
    if (!ordNum.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams();
      if (opts.token) qs.set('token', opts.token);
      if (opts.phone) qs.set('phone', opts.phone);
      const res = await apiRequest<{ order: Order }>(
        `/api/orders/${encodeURIComponent(ordNum.trim())}?${qs.toString()}`
      );
      setOrder(res.order);
    } catch (err) {
      setOrder(null);
      setError(err instanceof Error ? err.message : 'تعذر العثور على الطلب.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const o = params.get('order');
    const t = params.get('token');
    if (o && t) {
      setOrderInput(o);
      setTokenParam(t);
      fetchOrder(o, { token: t });
    }
  }, [route]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    fetchOrder(orderInput, { phone: phoneInput, token: tokenParam });
  };

  const currentStepIndex = order
    ? order.orderStatus === 'completed'
      ? 3
      : PIPELINE_STEPS.findIndex((s) => s.key === order.orderStatus)
    : -1;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-[#171717]">تتبع حالة الطلب</h1>
        <p className="text-sm text-[#777777] mt-1">
          أدخل رقم الطلب ورقم الهاتف المسجل عند الشراء لمتابعة حالة الدفع والتجهيز والتوصيل
        </p>
      </div>

      <form
        onSubmit={handleSearch}
        className="bg-[#FFFFFF] rounded-[16px] border border-[#171717]/10 p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
      >
        <div className="sm:col-span-5 space-y-1.5">
          <label htmlFor="track-order-number" className="block text-xs font-semibold text-[#171717]">
            رقم الطلب
          </label>
          <input
            id="track-order-number"
            type="text"
            required
            value={orderInput}
            onChange={(e) => setOrderInput(e.target.value)}
            placeholder="مثال: SBA-104123"
            className="w-full px-3.5 py-2.5 text-sm bg-[#F7F4EF] border border-[#171717]/15 rounded-[10px] tabular-nums"
          />
        </div>
        <div className="sm:col-span-5 space-y-1.5">
          <label htmlFor="track-phone" className="block text-xs font-semibold text-[#171717]">
            رقم الهاتف المسجل
          </label>
          <input
            id="track-phone"
            type="tel"
            dir="ltr"
            required={!tokenParam}
            value={phoneInput}
            onChange={(e) => setPhoneInput(e.target.value)}
            placeholder="77xxxxxxx"
            className="w-full px-3.5 py-2.5 text-sm bg-[#F7F4EF] border border-[#171717]/15 rounded-[10px] text-right tabular-nums"
          />
        </div>
        <div className="sm:col-span-2">
          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 rounded-[10px] bg-[#171717] text-[#FFFFFF] text-sm font-bold hover:bg-[#C5A46D] hover:text-[#171717] transition-colors inline-flex items-center justify-center gap-1.5"
          >
            <Search className="w-4 h-4" aria-hidden="true" />
            <span>{loading ? 'بحث...' : 'تتبع'}</span>
          </button>
        </div>
      </form>

      {error && (
        <div role="alert" className="bg-[#FFFFFF] rounded-[14px] border border-[#C83C3C]/30 p-5 text-sm font-semibold text-[#C83C3C]">
          {error}
        </div>
      )}

      {order && (
        <div className="space-y-6">
          {/* Status Summary */}
          <div className="bg-[#FFFFFF] rounded-[16px] border border-[#171717]/10 p-6 space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#171717]/10">
              <div>
                <p className="text-xs text-[#777777]">رقم الطلب</p>
                <h2 className="text-2xl font-bold text-[#171717] tabular-nums">{order.orderNumber}</h2>
                <p className="text-xs text-[#777777] mt-1">تاريخ الإنشاء: {formatDateTimeAr(order.createdAt)}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <StatusLabel
                  label={`حالة الطلب: ${ORDER_STATUS_META[order.orderStatus].label}`}
                  tone={ORDER_STATUS_META[order.orderStatus].tone}
                />
                <StatusLabel
                  label={`حالة الدفع: ${PAYMENT_STATUS_META[order.paymentStatus].label}`}
                  tone={PAYMENT_STATUS_META[order.paymentStatus].tone}
                />
              </div>
            </div>

            {/* Stages Pipeline */}
            {order.orderStatus !== 'cancelled' && (
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                {PIPELINE_STEPS.map((step, idx) => {
                  const completed = currentStepIndex >= idx;
                  return (
                    <div
                      key={step.key}
                      className={`p-3.5 rounded-[12px] border text-xs ${
                        completed
                          ? 'bg-[#F7F4EF] border-[#C5A46D] text-[#171717]'
                          : 'bg-[#FFFFFF] border-[#171717]/10 text-[#777777]'
                      }`}
                    >
                      <span className="block font-bold mb-1 tabular-nums">0{idx + 1}</span>
                      <span className="font-semibold">{step.label}</span>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Action if payment awaiting or rejected */}
            {(order.paymentStatus === 'awaiting_payment' || order.paymentStatus === 'rejected') && (
              <div className="p-4 rounded-[12px] bg-[#F7F4EF] border border-[#C5A46D]/40 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs font-semibold text-[#171717]">
                  {order.paymentStatus === 'rejected'
                    ? 'تم رفض إثبات التحويل السابق. يرجى مراجعة السبب في السجل أدناه ورفع إثبات جديد.'
                    : 'الطلب بانتظار استكمال الدفع المسبق ورفع صورة إثبات التحويل.'}
                </p>
                <button
                  type="button"
                  onClick={() =>
                    navigate(
                      `/orders/${encodeURIComponent(order.orderNumber)}/proof?token=${encodeURIComponent(order.trackingToken)}`
                    )
                  }
                  className="px-4 py-2 rounded-[10px] bg-[#171717] text-[#FFFFFF] text-xs font-bold hover:bg-[#C5A46D] hover:text-[#171717]"
                >
                  رفع إثبات التحويل
                </button>
              </div>
            )}

            {/* Delivery & Shipment Info */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div className="bg-[#F7F4EF] rounded-[12px] p-4 space-y-1.5 text-xs">
                <div className="flex items-center gap-2 font-bold text-[#171717]">
                  <Truck className="w-4 h-4 text-[#A6864E]" aria-hidden="true" />
                  <span>بيانات التوصيل</span>
                </div>
                <p>المستلم: {order.customer.fullName}</p>
                <p>
                  الوجهة: {order.customer.regionName} — {order.customer.cityOrArea}
                </p>
                {order.customer.addressDetails && <p>العنوان: {order.customer.addressDetails}</p>}
                {order.shipmentNumber && (
                  <p className="font-bold text-[#171717] pt-1 tabular-nums">
                    رقم الشحنة / التتبع: {order.shipmentNumber} {order.carrierName ? `(${order.carrierName})` : ''}
                  </p>
                )}
              </div>

              <div className="bg-[#F7F4EF] rounded-[12px] p-4 space-y-1.5 text-xs">
                <div className="flex items-center gap-2 font-bold text-[#171717]">
                  <PackageCheck className="w-4 h-4 text-[#A6864E]" aria-hidden="true" />
                  <span>ملخص الفاتورة المحفوظة</span>
                </div>
                <p className="tabular-nums">المجموع الفرعي: {formatPrice(order.subtotal, order.currency)}</p>
                <p className="tabular-nums">رسوم التوصيل: {formatPrice(order.shippingFee, order.currency)}</p>
                <p className="font-bold text-sm text-[#171717] tabular-nums pt-1">
                  الإجمالي: {formatPrice(order.total, order.currency)}
                </p>
              </div>
            </div>
          </div>

          {/* Items Snapshot */}
          <div className="bg-[#FFFFFF] rounded-[16px] border border-[#171717]/10 p-6 space-y-4">
            <h3 className="text-base font-bold text-[#171717]">المنتجات المشمولة في الطلب</h3>
            <div className="divide-y divide-[#171717]/8">
              {order.items.map((item) => (
                <div key={item.id} className="py-3 flex items-center justify-between gap-4 text-sm">
                  <div>
                    <p className="font-bold text-[#171717]">{item.productName}</p>
                    <p className="text-xs text-[#777777] tabular-nums">
                      الحجم: {item.sizeLabel} · الكمية: {item.quantity} · سعر الوحدة: {formatPrice(item.unitPrice, order.currency)}
                    </p>
                  </div>
                  <span className="font-bold tabular-nums">{formatPrice(item.lineTotal, order.currency)}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Status History Log */}
          <div className="bg-[#FFFFFF] rounded-[16px] border border-[#171717]/10 p-6 space-y-4">
            <h3 className="text-base font-bold text-[#171717]">سجل تحديثات الطلب</h3>
            <ul className="space-y-3">
              {order.statusHistory.map((entry) => (
                <li key={entry.id} className="p-3.5 rounded-[12px] bg-[#F7F4EF] text-xs space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-[#171717]">
                      {ORDER_STATUS_META[entry.orderStatus].label} · {PAYMENT_STATUS_META[entry.paymentStatus].label}
                    </span>
                    <span className="text-[#777777] tabular-nums">{formatDateTimeAr(entry.createdAt)}</span>
                  </div>
                  <p className="text-[#171717]/80">{entry.note}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
