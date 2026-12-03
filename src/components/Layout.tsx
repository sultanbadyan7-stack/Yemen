import React, { useState } from 'react';
import { Menu, ShoppingBag, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { CartDrawer } from './CartDrawer';

export function Layout({ children }: { children: React.ReactNode }) {
  const {
    bootstrap,
    currency,
    setCurrency,
    cart,
    setCartDrawerOpen,
    route,
    navigate,
    toasts,
    dismissToast,
  } = useStore();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const totalQty = cart.reduce((sum, item) => sum + item.quantity, 0);
  const storeName = bootstrap?.settings.storeName || 'دار سبأ للعطور';
  const yerEnabled = bootstrap?.currencies.yerEnabled ?? true;
  const sarEnabled = bootstrap?.currencies.sarEnabled ?? true;

  const navLinks = [
    { label: 'الرئيسية', path: '/' },
    { label: 'العطور', path: '/products' },
    { label: 'التصنيفات', path: '/categories' },
    { label: 'تتبع الطلب', path: '/track' },
    { label: 'عن المتجر', path: '/about' },
  ];

  const isActive = (path: string) => {
    if (path === '/') return route === '/';
    return route.startsWith(path);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F4EF] text-[#171717]">
      {/* Slim Store Announcement & Currency Utility Bar (<=38px) */}
      <div className="bg-[#171717] text-[#F7F4EF] text-xs border-b border-[#C5A46D]/25">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-9 flex items-center justify-between gap-4">
          <p className="truncate text-[#F7F4EF]/85">
            {bootstrap?.settings.announcementText || 'عطور فاخرة وتوصيل منظم لجميع المحافظات اليمنية'}
          </p>
          <div className="flex items-center gap-2 shrink-0" role="group" aria-label="اختيار العملة">
            {yerEnabled && (
              <button
                type="button"
                onClick={() => setCurrency('YER')}
                className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  currency === 'YER'
                    ? 'bg-[#C5A46D] text-[#171717]'
                    : 'text-[#F7F4EF]/75 hover:text-[#FFFFFF]'
                }`}
              >
                ر.ي (YER)
              </button>
            )}
            {sarEnabled && (
              <button
                type="button"
                onClick={() => setCurrency('SAR')}
                className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  currency === 'SAR'
                    ? 'bg-[#C5A46D] text-[#171717]'
                    : 'text-[#F7F4EF]/75 hover:text-[#FFFFFF]'
                }`}
              >
                ر.س (SAR)
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Header — 3-Zone Contract */}
      <header className="sticky top-0 z-40 bg-[#FFFFFF]/95 backdrop-blur-md border-b border-[#171717]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => navigate('/')}
            className="text-xl font-bold text-[#171717] tracking-tight whitespace-nowrap shrink-0 hover:text-[#A6864E] transition-colors"
          >
            {storeName}
          </button>

          {/* Zone 2: 5 Concise Single-Line Navigation Links */}
          <nav aria-label="القائمة الرئيسية" className="hidden md:flex items-center gap-7">
            {navLinks.map((link) => (
              <button
                key={link.path}
                type="button"
                onClick={() => navigate(link.path)}
                className={`text-sm font-semibold whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  isActive(link.path)
                    ? 'text-[#171717] border-[#C5A46D]'
                    : 'text-[#777777] border-transparent hover:text-[#171717]'
                }`}
              >
                {link.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Primary Action (Cart) + Mobile Drawer Trigger */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setCartDrawerOpen(true)}
              aria-label={`فتح سلة المشتريات، تحتوي على ${totalQty} منتجات`}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-[12px] bg-[#171717] text-[#FFFFFF] text-sm font-semibold hover:bg-[#C5A46D] hover:text-[#171717] transition-colors whitespace-nowrap shrink-0"
            >
              <ShoppingBag className="w-4 h-4" aria-hidden="true" />
              <span>السلة</span>
              <span className="tabular-nums text-xs opacity-90">({totalQty})</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'إغلاق القائمة' : 'فتح القائمة'}
              aria-expanded={mobileMenuOpen}
              className="md:hidden w-11 h-11 rounded-[10px] border border-[#171717]/15 flex items-center justify-center text-[#171717]"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileMenuOpen && (
          <nav
            aria-label="قائمة الجوال"
            className="md:hidden bg-[#FFFFFF] border-t border-[#171717]/10 px-4 py-4 space-y-1"
          >
            {navLinks.map((link) => (
              <button
                key={link.path}
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  navigate(link.path);
                }}
                className={`block w-full text-right px-3 py-2.5 rounded-[10px] text-sm font-semibold ${
                  isActive(link.path)
                    ? 'bg-[#F7F4EF] text-[#171717]'
                    : 'text-[#777777] hover:bg-[#F7F4EF]/60'
                }`}
              >
                {link.label}
              </button>
            ))}
          </nav>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1">{children}</main>

      {/* Footer */}
      <footer className="bg-[#171717] text-[#F7F4EF] border-t border-[#C5A46D]/20 mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="md:col-span-2 space-y-3">
            <h2 className="text-xl font-bold text-[#C5A46D]">{storeName}</h2>
            <p className="text-sm text-[#F7F4EF]/75 max-w-md leading-relaxed">
              {bootstrap?.settings.storeTagline ||
                'وجهة متخصصة في العطور الشرقية والعود المعتق مع خدمة توصيل تغطي المحافظات اليمنية.'}
            </p>
            <p className="text-xs text-[#F7F4EF]/60">
              {bootstrap?.settings.address} · {bootstrap?.settings.workingHours}
            </p>
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-bold text-[#FFFFFF]">روابط المتجر</h3>
            <ul className="space-y-2 text-sm text-[#F7F4EF]/75">
              <li>
                <button type="button" onClick={() => navigate('/products')} className="hover:text-[#C5A46D] transition-colors">
                  جميع العطور
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('/categories')} className="hover:text-[#C5A46D] transition-colors">
                  التصنيفات
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('/track')} className="hover:text-[#C5A46D] transition-colors">
                  تتبع حالة الطلب
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('/about')} className="hover:text-[#C5A46D] transition-colors">
                  المعلومات والتواصل
                </button>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-bold text-[#FFFFFF]">التواصل والإدارة</h3>
            <ul className="space-y-2 text-sm text-[#F7F4EF]/75">
              <li className="tabular-nums" dir="ltr">{bootstrap?.settings.phone}</li>
              <li>{bootstrap?.settings.email}</li>
              <li className="pt-2">
                <button
                  type="button"
                  onClick={() => navigate('/admin')}
                  className="text-xs font-semibold text-[#C5A46D] hover:underline"
                >
                  بوابة لوحة الإدارة
                </button>
              </li>
            </ul>
          </div>
        </div>
        <div className="border-t border-[#FFFFFF]/10 py-4 px-4 sm:px-6">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#F7F4EF]/55">
            <span>© {new Date().getFullYear()} {storeName}. جميع الحقوق محفوظة.</span>
            <span>الدفع المسبق عبر الوسائل المعتمدة · العملات المدعومة: YER / SAR</span>
          </div>
        </div>
      </footer>

      <CartDrawer />

      {/* Toast Feedback Region */}
      <div
        aria-live="polite"
        className="fixed bottom-4 left-4 z-50 flex flex-col gap-2 max-w-sm w-full px-4 sm:px-0 pointer-events-none"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`pointer-events-auto rounded-[12px] px-4 py-3 shadow-lg border text-sm font-semibold flex items-center justify-between gap-3 ${
              toast.type === 'success'
                ? 'bg-[#FFFFFF] text-[#25834B] border-[#25834B]/30'
                : toast.type === 'error'
                  ? 'bg-[#FFFFFF] text-[#C83C3C] border-[#C83C3C]/30'
                  : 'bg-[#171717] text-[#FFFFFF] border-[#C5A46D]/40'
            }`}
          >
            <span>{toast.text}</span>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="إغلاق الإشعار"
              className="opacity-70 hover:opacity-100"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
