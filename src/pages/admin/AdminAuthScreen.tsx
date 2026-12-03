import React, { useEffect, useState } from 'react';
import { Lock, ShieldCheck } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { apiRequest, setAdminToken } from '../../lib/api';
import type { AdminRole } from '../../types/store';

export interface AuthenticatedAdminUser {
  email: string;
  name: string;
  role: AdminRole;
}

interface AdminAuthScreenProps {
  onAuthenticated: (user: AuthenticatedAdminUser) => void;
}

export function AdminAuthScreen({ onAuthenticated }: AdminAuthScreenProps) {
  const { navigate, showToast } = useStore();
  const [statusLoading, setStatusLoading] = useState(true);
  const [bootstrapRequired, setBootstrapRequired] = useState(false);
  const [hasEnvPasscode, setHasEnvPasscode] = useState(false);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<{ hasEnvPasscode: boolean; bootstrapRequired: boolean }>('/api/admin/auth-status')
      .then((res) => {
        setBootstrapRequired(res.bootstrapRequired);
        setHasEnvPasscode(res.hasEnvPasscode);
      })
      .catch(() => {})
      .finally(() => setStatusLoading(false));
  }, []);

  const handleBootstrap = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiRequest<{ token: string; user: AuthenticatedAdminUser }>(
        '/api/admin/bootstrap',
        {
          method: 'POST',
          body: JSON.stringify({ name, email, password }),
        }
      );
      setAdminToken(res.token);
      showToast('تم إنشاء حساب صاحب المتجر بنجاح.', 'success');
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر إعداد حساب الإدارة.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiRequest<{ token: string; user: AuthenticatedAdminUser }>(
        '/api/admin/login',
        {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        }
      );
      setAdminToken(res.token);
      showToast('تم تسجيل الدخول إلى لوحة الإدارة.', 'success');
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'بيانات الدخول غير صحيحة.');
    } finally {
      setSubmitting(false);
    }
  };

  if (statusLoading) {
    return (
      <div className="min-h-screen bg-[#F7F4EF] flex items-center justify-center p-4">
        <div className="w-full max-w-md h-80 bg-[#FFFFFF] rounded-[16px] border border-[#171717]/10 animate-pulse" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F4EF] flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md bg-[#FFFFFF] rounded-[16px] border border-[#171717]/10 p-6 sm:p-8 space-y-6">
        <div className="flex items-center justify-between">
          <div className="w-11 h-11 rounded-[12px] bg-[#171717] text-[#C5A46D] flex items-center justify-center">
            {bootstrapRequired ? <ShieldCheck className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
          </div>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="text-xs font-semibold text-[#777777] hover:text-[#171717]"
          >
            العودة للمتجر
          </button>
        </div>

        {bootstrapRequired ? (
          <>
            <div className="space-y-1">
              <h1 className="text-2xl font-bold text-[#171717]">الإعداد الأولي لحساب المالك</h1>
              <p className="text-xs text-[#777777] leading-relaxed">
                لإدارة المتجر لأول مرة، أنشئ حساب صاحب المتجر (Owner) بكلمة مرور قوية. يُغلق هذا النموذج تلقائياً بعد التفعيل.
              </p>
            </div>

            {error && (
              <div role="alert" className="p-3 rounded-[10px] bg-[#C83C3C]/10 border border-[#C83C3C]/30 text-xs font-semibold text-[#C83C3C]">
                {error}
              </div>
            )}

            <form onSubmit={handleBootstrap} className="space-y-4">
              <div className="space-y-1">
                <label htmlFor="boot-name" className="block text-xs font-semibold text-[#171717]">
                  اسم صاحب المتجر
                </label>
                <input
                  id="boot-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="الاسم الكامل"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F7F4EF] border border-[#171717]/15 rounded-[10px]"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="boot-email" className="block text-xs font-semibold text-[#171717]">
                  البريد الإلكتروني
                </label>
                <input
                  id="boot-email"
                  type="email"
                  required
                  dir="ltr"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="owner@example.com"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F7F4EF] border border-[#171717]/15 rounded-[10px] text-right"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="boot-pass" className="block text-xs font-semibold text-[#171717]">
                  كلمة المرور (8 أحرف فأكثر)
                </label>
                <input
                  id="boot-pass"
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F7F4EF] border border-[#171717]/15 rounded-[10px]"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 rounded-[12px] bg-[#171717] text-[#FFFFFF] text-sm font-bold hover:bg-[#C5A46D] hover:text-[#171717] transition-colors"
              >
                {submitting ? 'جاري التفعيل...' : 'تفعيل حساب المالك والدخول'}
              </button>
            </form>
          </>
        ) : (
          <>
            <div className="space-y-1">
              <h1 className="text-2xl font-bold text-[#171717]">دخول لوحة الإدارة</h1>
              <p className="text-xs text-[#777777]">
                {hasEnvPasscode
                  ? 'أدخل رمز المرور المعتمد للوصول إلى لوحة تحكم المتجر.'
                  : 'سجّل الدخول بحساب صاحب المتجر أو المدير المعتمد.'}
              </p>
            </div>

            {error && (
              <div role="alert" className="p-3 rounded-[10px] bg-[#C83C3C]/10 border border-[#C83C3C]/30 text-xs font-semibold text-[#C83C3C]">
                {error}
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-4">
              {!hasEnvPasscode && (
                <div className="space-y-1">
                  <label htmlFor="login-email" className="block text-xs font-semibold text-[#171717]">
                    البريد الإلكتروني
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    required
                    dir="ltr"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="owner@example.com"
                    className="w-full px-3.5 py-2.5 text-sm bg-[#F7F4EF] border border-[#171717]/15 rounded-[10px] text-right"
                  />
                </div>
              )}

              <div className="space-y-1">
                <label htmlFor="login-pass" className="block text-xs font-semibold text-[#171717]">
                  كلمة المرور
                </label>
                <input
                  id="login-pass"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F7F4EF] border border-[#171717]/15 rounded-[10px]"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 rounded-[12px] bg-[#171717] text-[#FFFFFF] text-sm font-bold hover:bg-[#C5A46D] hover:text-[#171717] transition-colors"
              >
                {submitting ? 'جاري التحقق...' : 'تسجيل الدخول'}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
