import React, { useState } from 'react';
import { ArrowLeft, ChevronDown, ChevronUp, KeyRound, LogIn, Mail, UserPlus } from 'lucide-react';
import { Toast } from '../components/layout/Toast';
import { authService } from '../services/auth.service';
import { useDutyStore } from '../store/useDutyStore';

export const LoginGateScreen: React.FC = () => {
  const loginWithEmail = useDutyStore((s) => s.loginWithEmail);
  const registerWithEmail = useDutyStore((s) => s.registerWithEmail);
  const loginWithOAuth = useDutyStore((s) => s.loginWithOAuth);
  const submitAdminLogin = useDutyStore((s) => s.submitAdminLogin);
  const syncStatus = useDutyStore((s) => s.syncStatus);

  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [busy, setBusy] = useState(false);

  // Legacy numeric code fallback
  const [showLegacy, setShowLegacy] = useState(false);
  const [code, setCode] = useState('');
  const [legacyStep, setLegacyStep] = useState<'code' | 'secret'>('code');
  const [secret, setSecret] = useState('');

  const isTestSandbox = authService.isTestSandbox();

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) return;
    setBusy(true);
    try {
      if (authTab === 'login') {
        await loginWithEmail(email, password);
      } else {
        await registerWithEmail(email, password, fullName);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleOAuth = async (provider: 'google' | 'facebook') => {
    setBusy(true);
    try {
      await loginWithOAuth(provider, isTestSandbox && email.trim() ? email.trim() : undefined);
    } finally {
      setBusy(false);
    }
  };

  const handleLegacySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (legacyStep === 'code') {
      if (code.trim() === '0') {
        setSecret('');
        setLegacyStep('secret');
        return;
      }
      const ok = submitAdminLogin(code);
      if (ok) setCode('');
      return;
    }
    const ok = submitAdminLogin('0', secret);
    if (ok) {
      setCode('');
      setSecret('');
      setLegacyStep('code');
    }
  };

  return (
    <div className="min-h-[100dvh] bg-[#E9EBEF] flex justify-center">
      <div className="w-full max-w-[540px] min-h-[100dvh] bg-[#F6F6F8] shadow-xl relative flex flex-col justify-between safe-top safe-bottom">
        <Toast />

        {/* Top Red Hero */}
        <div className="bg-[#FF1744] text-white px-6 pt-10 pb-14 rounded-b-[36px] shadow-md text-center">
          <div className="w-20 h-20 rounded-full mx-auto overflow-hidden border-[3px] border-white/80 shadow-lg bg-black">
            <img
              src="./app-icon.jpg"
              alt="Gác"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="flex items-center justify-center gap-2 mt-3">
            <h1 className="text-2xl font-black tracking-tight">Gác</h1>
            {isTestSandbox && (
              <span className="px-2 py-0.5 rounded-lg bg-amber-400 text-slate-950 text-[10px] font-black uppercase">
                TEST SANDBOX
              </span>
            )}
          </div>
          <p className="text-xs text-white/90 font-medium mt-1">
            Quản lý lịch gác đa đơn vị • Đồng bộ tài khoản cá nhân
          </p>
        </div>

        {/* Auth Card */}
        <div className="px-4 -mt-9 flex-1 space-y-3 pb-4">
          <div className="bg-white rounded-[24px] border border-slate-200/90 shadow-lg p-5 space-y-4">
            {/* Switch Login / Register */}
            <div className="grid grid-cols-2 bg-slate-100 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setAuthTab('login')}
                className={`py-2 rounded-[10px] text-xs font-extrabold transition-all ${
                  authTab === 'login'
                    ? 'bg-white text-[#111318] shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Đăng nhập
              </button>
              <button
                type="button"
                onClick={() => setAuthTab('register')}
                className={`py-2 rounded-[10px] text-xs font-extrabold transition-all ${
                  authTab === 'register'
                    ? 'bg-white text-[#111318] shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Tạo tài khoản
              </button>
            </div>

            <form onSubmit={handleAuthSubmit} className="space-y-3">
              {authTab === 'register' && (
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Họ và tên
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ví dụ: Nguyễn Văn An"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-semibold outline-none focus:ring-2 focus:ring-[#FF1744]"
                  />
                </div>
              )}

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Email tài khoản cá nhân
                </label>
                <input
                  type="email"
                  required
                  placeholder="ten@gmail.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-semibold outline-none focus:ring-2 focus:ring-[#FF1744]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Mật khẩu
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  placeholder="Tối thiểu 6 ký tự..."
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-semibold outline-none focus:ring-2 focus:ring-[#FF1744]"
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full py-3 rounded-xl bg-[#FF1744] hover:bg-[#D5002F] disabled:opacity-60 text-white text-sm font-extrabold flex items-center justify-center gap-2 shadow-sm transition-colors"
              >
                {authTab === 'login' ? (
                  <>
                    <Mail className="w-4 h-4" />
                    <span>Đăng nhập bằng Email</span>
                  </>
                ) : (
                  <>
                    <UserPlus className="w-4 h-4" />
                    <span>Đăng ký tài khoản mới</span>
                  </>
                )}
              </button>
            </form>

            {/* Divider */}
            <div className="relative flex items-center py-0.5">
              <div className="flex-1 border-t border-slate-200" />
              <span className="px-2.5 text-[10px] font-bold uppercase text-slate-400">
                Hoặc đăng nhập nhanh
              </span>
              <div className="flex-1 border-t border-slate-200" />
            </div>

            {/* Google & Facebook */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => handleOAuth('google')}
                className="py-2.5 px-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-extrabold flex items-center justify-center gap-2 transition-colors"
              >
                <span className="w-4 h-4 rounded-full bg-rose-500 text-white text-[10px] font-black flex items-center justify-center">
                  G
                </span>
                <span>Google</span>
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => handleOAuth('facebook')}
                className="py-2.5 px-3 rounded-xl border border-[#1877F2]/30 bg-[#1877F2]/5 hover:bg-[#1877F2]/10 text-[#1877F2] text-xs font-extrabold flex items-center justify-center gap-2 transition-colors"
              >
                <span className="w-4 h-4 rounded-full bg-[#1877F2] text-white text-[10px] font-black flex items-center justify-center">
                  f
                </span>
                <span>Facebook</span>
              </button>
            </div>

            <div className="pt-0.5 flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
              <span
                className={`w-2 h-2 rounded-full ${
                  syncStatus === 'synced'
                    ? 'bg-[#10B981]'
                    : syncStatus === 'syncing'
                    ? 'bg-amber-400 animate-pulse'
                    : 'bg-slate-300'
                }`}
              />
              <span>
                {isTestSandbox
                  ? 'Chế độ Test cục bộ (không ghi vào dữ liệu thật)'
                  : syncStatus === 'synced'
                  ? 'Đã kết nối máy chủ'
                  : syncStatus === 'syncing'
                  ? 'Đang kết nối máy chủ...'
                  : 'Chế độ ngoại tuyến'}
              </span>
            </div>
          </div>

          {/* Collapsible Legacy Numeric Code Mode */}
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
            <button
              type="button"
              onClick={() => setShowLegacy((v) => !v)}
              className="w-full px-4 py-3 flex items-center justify-between text-xs font-bold text-slate-600 hover:bg-slate-50 transition-colors"
            >
              <span>Đăng nhập bằng mã số nội bộ (Chế độ cũ)</span>
              {showLegacy ? (
                <ChevronUp className="w-4 h-4 text-slate-400" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-400" />
              )}
            </button>

            {showLegacy && (
              <form
                onSubmit={handleLegacySubmit}
                className="px-4 pb-4 pt-1 border-t border-slate-100 space-y-3"
              >
                {legacyStep === 'code' ? (
                  <>
                    <input
                      type="password"
                      inputMode="numeric"
                      placeholder="Nhập mã số nội bộ..."
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-bold tracking-widest outline-none focus:ring-2 focus:ring-[#10B981]"
                    />
                    <button
                      type="submit"
                      className="w-full py-2.5 rounded-xl bg-[#10B981] hover:bg-[#059669] text-white text-xs font-extrabold flex items-center justify-center gap-1.5"
                    >
                      <LogIn className="w-3.5 h-3.5" />
                      <span>Vào bằng mã số</span>
                    </button>
                  </>
                ) : (
                  <>
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                      <KeyRound className="w-3.5 h-3.5 text-[#FF1744]" />
                      <span>Xác thực mật mã lớp 2</span>
                    </div>
                    <input
                      type="password"
                      autoComplete="off"
                      autoFocus
                      placeholder="Nhập mật mã..."
                      value={secret}
                      onChange={(e) => setSecret(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-bold tracking-widest outline-none focus:ring-2 focus:ring-[#FF1744]"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setLegacyStep('code');
                          setSecret('');
                        }}
                        className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 flex items-center gap-1"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        <span>Quay lại</span>
                      </button>
                      <button
                        type="submit"
                        className="flex-1 py-2 rounded-xl bg-[#FF1744] text-white text-xs font-bold"
                      >
                        Xác nhận
                      </button>
                    </div>
                  </>
                )}
              </form>
            )}
          </div>
        </div>

        <div className="py-4 text-center text-[11px] text-slate-400 font-medium">
          Liên kết Email • Google • Facebook về cùng 1 tài khoản
        </div>
      </div>
    </div>
  );
};
