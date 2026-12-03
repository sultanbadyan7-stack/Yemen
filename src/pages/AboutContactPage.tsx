import { Clock, Mail, MapPin, Phone, ShieldCheck } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export function AboutContactPage() {
  const { bootstrap, navigate } = useStore();
  const settings = bootstrap?.settings;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-10">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold text-[#171717]">المعلومات والتواصل</h1>
        <p className="text-sm text-[#777777]">
          تعرف على سياسات الشراء والدفع المسبق والتوصيل وقنوات التواصل المباشر مع {settings?.storeName || 'المتجر'}.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-[#FFFFFF] rounded-[16px] border border-[#171717]/10 p-6 space-y-4">
          <h2 className="text-lg font-bold text-[#171717]">قنوات التواصل</h2>
          <ul className="space-y-3 text-sm text-[#171717]">
            <li className="flex items-center gap-3">
              <Phone className="w-4 h-4 text-[#A6864E] shrink-0" aria-hidden="true" />
              <span className="tabular-nums" dir="ltr">{settings?.phone}</span>
            </li>
            <li className="flex items-center gap-3">
              <Mail className="w-4 h-4 text-[#A6864E] shrink-0" aria-hidden="true" />
              <span>{settings?.email}</span>
            </li>
            <li className="flex items-center gap-3">
              <MapPin className="w-4 h-4 text-[#A6864E] shrink-0" aria-hidden="true" />
              <span>{settings?.address}</span>
            </li>
            <li className="flex items-center gap-3">
              <Clock className="w-4 h-4 text-[#A6864E] shrink-0" aria-hidden="true" />
              <span>{settings?.workingHours}</span>
            </li>
          </ul>
        </div>

        <div className="bg-[#FFFFFF] rounded-[16px] border border-[#171717]/10 p-6 space-y-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#A6864E]" aria-hidden="true" />
            <h2 className="text-lg font-bold text-[#171717]">آلية الدفع والتوصيل</h2>
          </div>
          <div className="space-y-3 text-sm text-[#777777] leading-relaxed">
            <p>
              يعتمد المتجر نظام <strong className="text-[#171717]">الدفع المسبق فقط</strong> عبر الوسائل المعلنة في صفحة الدفع. لا يتوفر خيار الدفع عند الاستلام.
            </p>
            <p>
              بعد رفع صورة إثبات التحويل، يراجع فريق الإدارة الإيصال ويؤكد استلام المبلغ قبل شحن الطلب، ويمكنك متابعة كل مرحلة عبر صفحة{' '}
              <button
                type="button"
                onClick={() => navigate('/track')}
                className="text-[#A6864E] font-semibold hover:underline"
              >
                تتبع الطلب
              </button>
              .
            </p>
            <p>{settings?.returnPolicyNote}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
