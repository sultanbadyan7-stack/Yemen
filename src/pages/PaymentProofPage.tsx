import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ImagePlus, RefreshCw, Trash2 } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { apiRequest, formatPrice } from '../lib/api';
import type { Order } from '../types/store';

export function PaymentProofPage({
  orderNumber,
  token,
  methodIdParam,
}: {
  orderNumber: string;
  token: string;
  methodIdParam?: string;
}) {
  const { bootstrap, navigate, showToast } = useStore();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [paymentMethodId, setPaymentMethodId] = useState(methodIdParam || '');
  const [transferReference, setTransferReference] = useState('');
  const [senderNote, setSenderNote] = useState('');
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const paymentMethods = bootstrap?.paymentMethods || [];

  useEffect(() => {
    setLoading(true);
    apiRequest<{ order: Order }>(
      `/api/orders/${encodeURIComponent(orderNumber)}?token=${encodeURIComponent(token)}`
    )
      .then((res) => {
        setOrder(res.order);
        if (!paymentMethodId) {
          setPaymentMethodId(
            methodIdParam || res.order.selectedPaymentMethodId || paymentMethods[0]?.id || ''
          );
        }
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'تعذر تحميل بيانات الطلب.');
      })
      .finally(() => setLoading(false));
  }, [orderNumber, token]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      showToast('يُسمح برفع الصور بصيغة JPG أو PNG أو WebP فقط.', 'error');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showToast('حجم الصورة يجب ألا يتجاوز 5 ميجابايت.', 'error');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPreviewDataUrl(reader.result);
        setFileName(file.name);
      }
    };
    reader.readAsDataURL(file);
  };

  const clearSelectedFile = () => {
    setPreviewDataUrl(null);
    setFileName('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!order) return;
    if (!previewDataUrl) {
      showToast('يرجى إرفاق صورة إثبات التحويل قبل الإرسال.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const activeMethodId = paymentMethodId || order.selectedPaymentMethodId || paymentMethods[0]?.id;
      await apiRequest(`/api/payments/${encodeURIComponent(order.orderNumber)}/proof`, {
        method: 'POST',
        body: JSON.stringify({
          paymentMethodId: activeMethodId,
          receiptDataUrl: previewDataUrl,
          transferReference: transferReference.trim(),
          senderNote: senderNote.trim(),
          token: order.trackingToken,
        }),
      });
      showToast('تم إرسال إثبات التحويل بنجاح للمراجعة.', 'success');
      navigate(
        `/orders/${encodeURIComponent(order.orderNumber)}/confirmation?token=${encodeURIComponent(order.trackingToken)}`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر رفع إثبات التحويل.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12 space-y-4 animate-pulse">
        <div className="h-8 bg-[#FFFFFF] rounded w-1/2" />
        <div className="h-72 bg-[#FFFFFF] rounded-[16px]" />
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
          الانتقال إلى تتبع الطلب
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div>
        <p className="text-xs font-semibold text-[#A6864E] tabular-nums">
          طلب رقم: {order.orderNumber} · الإجمالي: {formatPrice(order.total, order.currency)}
        </p>
        <h1 className="text-3xl font-bold text-[#171717] mt-1">رفع إثبات التحويل</h1>
        <p className="text-sm text-[#777777] mt-1">
          أرفق صورة واضحة لإيصال التحويل. تبقى حالة الدفع «بانتظار مراجعة الإثبات» حتى يتم اعتمادها من الإدارة.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="bg-[#FFFFFF] rounded-[16px] border border-[#171717]/10 p-6 sm:p-8 space-y-6">
        <div className="space-y-1.5">
          <label htmlFor="proof-method" className="block text-sm font-semibold text-[#171717]">
            وسيلة الدفع المستخدمة
          </label>
          <select
            id="proof-method"
            value={paymentMethodId || order.selectedPaymentMethodId || paymentMethods[0]?.id || ''}
            onChange={(e) => setPaymentMethodId(e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm bg-[#F7F4EF] border border-[#171717]/15 rounded-[10px]"
          >
            {paymentMethods.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </div>

        {/* File Upload + Preview + Delete/Replace */}
        <div className="space-y-2">
          <label htmlFor="receipt-upload" className="block text-sm font-semibold text-[#171717]">
            صورة إشعار التحويل (JPG / PNG / WebP) <span className="text-[#C83C3C]">*</span>
          </label>
          <input
            ref={fileInputRef}
            id="receipt-upload"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileChange}
            className="sr-only"
          />

          {!previewDataUrl ? (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full py-12 px-4 rounded-[14px] border-2 border-dashed border-[#C5A46D]/60 bg-[#F7F4EF]/60 hover:bg-[#F7F4EF] transition-colors flex flex-col items-center justify-center gap-3 text-center"
            >
              <div className="w-12 h-12 rounded-2xl bg-[#FFFFFF] border border-[#171717]/10 flex items-center justify-center text-[#A6864E]">
                <ImagePlus className="w-6 h-6" aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-bold text-[#171717]">اضغط لاختيار صورة إثبات التحويل</p>
                <p className="text-xs text-[#777777] mt-1">الحد الأقصى للحجم 5 ميجابايت</p>
              </div>
            </button>
          ) : (
            <div className="rounded-[14px] border border-[#171717]/15 bg-[#F7F4EF] p-4 space-y-4">
              <div className="rounded-[10px] overflow-hidden bg-[#FFFFFF] border border-[#171717]/10 max-h-80 flex items-center justify-center">
                <img src={previewDataUrl} alt="معاينة إثبات التحويل" className="max-h-80 object-contain" />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs font-semibold text-[#171717] truncate">{fileName}</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-3 py-2 rounded-[10px] bg-[#FFFFFF] border border-[#171717]/15 text-xs font-semibold inline-flex items-center gap-1.5 hover:border-[#C5A46D]"
                  >
                    <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>استبدال الصورة</span>
                  </button>
                  <button
                    type="button"
                    onClick={clearSelectedFile}
                    className="px-3 py-2 rounded-[10px] bg-[#FFFFFF] border border-[#C83C3C]/30 text-[#C83C3C] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#C83C3C]/10"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>حذف</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="proof-ref" className="block text-sm font-semibold text-[#171717]">
              رقم مرجع العملية / الحوالة
            </label>
            <input
              id="proof-ref"
              type="text"
              value={transferReference}
              onChange={(e) => setTransferReference(e.target.value)}
              placeholder="مثال: 99482104"
              className="w-full px-3.5 py-2.5 text-sm bg-[#F7F4EF] border border-[#171717]/15 rounded-[10px] tabular-nums"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="proof-note" className="block text-sm font-semibold text-[#171717]">
              ملاحظة إضافية (اختياري)
            </label>
            <input
              id="proof-note"
              type="text"
              value={senderNote}
              onChange={(e) => setSenderNote(e.target.value)}
              placeholder="اسم المحوِّل أو وقت التحويل..."
              className="w-full px-3.5 py-2.5 text-sm bg-[#F7F4EF] border border-[#171717]/15 rounded-[10px]"
            />
          </div>
        </div>

        <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() =>
              navigate(`/orders/${encodeURIComponent(order.orderNumber)}/payment?token=${encodeURIComponent(order.trackingToken)}`)
            }
            className="px-4 py-2.5 rounded-[12px] border border-[#171717]/15 text-sm font-semibold text-[#171717] hover:bg-[#F7F4EF]"
          >
            العودة لوسائل الدفع
          </button>

          <button
            type="submit"
            disabled={!previewDataUrl || submitting}
            className="px-6 py-3.5 rounded-[12px] bg-[#171717] text-[#FFFFFF] text-sm font-bold hover:bg-[#C5A46D] hover:text-[#171717] transition-colors inline-flex items-center gap-2 disabled:opacity-50"
          >
            <span>{submitting ? 'جاري رفع الإثبات...' : 'إرسال الطلب وإثبات التحويل'}</span>
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </form>
    </div>
  );
}
