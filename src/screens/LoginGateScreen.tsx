import React, { useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  KeyRound,
  LogIn,
  Mail,
  UserPlus,
  X,
} from 'lucide-react';
import { Toast } from '../components/layout/Toast';
import { authService, SandboxAccountSummary } from '../services/auth.service';
import { useDutyStore } from '../store/useDutyStore';

const GoogleIcon: React.FC = () => (
  <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
    <path
      fill="#EA4335"
      d="M12 5c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 1.77 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.91 6.16-4.91Z"
    />
    <path
      fill="#4285F4"
      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09Z"
    />
    <path
      fill="#FBBC05"
      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62Z"
    />
    <path
      fill="#34A853"
      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23Z"
    />
  </svg>
);

const FacebookIcon: React.FC = () => (
  <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
    <path
      fill="#1877F2"
      d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073C0 18.1 4.388 23.094 10.125 24v-8.437H7.078v-3.49h3.047V9.41c0-3.025 1.792-4.697 4.533-4.697 1.312 0 2.686.236 2.686.236v2.97h-1.513c-1.491 0-1.956.93-1.956 1.886v2.268h3.328l-.532 3.49h-2.796V24C19.612 23.094 24 18.1 24 12.073Z"
    />
  </svg>
);

export const LoginGateScreen: React.FC = () => {
  const loginWithEmail = useDutyStore((s) => s.loginWithEmail);
  const registerWithEmail = useDutyStore((s) => s.registerWithEmail);
  const loginWithOAuth = useDutyStore((s) => s.loginWithOAuth);
  const requestPasswordReset = useDutyStore((s) => s.requestPasswordReset);
  const submitAdminLogin = useDutyStore((s) => s.submitAdminLogin);
  const syncStatus = useDutyStore((s) => s.syncStatus);

  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');
  const [forgotMode, setForgotMode] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [busy, setBusy] = useState(false);

  // Sandbox OAuth picker
  const [sandboxOAuth, setSandboxOAuth] = useState<'google' | 'facebook' | null>(null);
  const [sandboxEmail, setSandboxEmail] = useState('');
  const [sandboxName, setSandboxName] = useState('');
  const [sandboxAccounts, setSandboxAccounts] = useState<SandboxAccountSummary[]>([]);

  // Legacy numeric code fallback
  const [showLegacy, setShowLegacy] = useState(false);
  const [code, setCode] = useState('');
  const [legacyStep, setLegacyStep] = useState<'code' | 'secret'>('code');
  const [secret, setSecret] = useState('');

  const isTestSandbox = authService.isTestSandbox();

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (forgotMode) {
      if (!email.trim()) return;
      setBusy(true);
      try {
        const ok = await requestPasswordReset(email);
        if (ok) setForgotMode(false);
      } finally {
        setBusy(false);
      }
      return;
    }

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

  const handleOAuthClick = async (provider: 'google' | 'facebook') => {
    if (isTestSandbox) {
      setSandboxAccounts(authService.listSandboxAccounts());
      setSandboxEmail(
        email.trim() ||
          (provider === 'google' ? 'google.user@gmail.com' : 'fb.user@facebook.com')
      );
      setSandboxName(
        provider === 'google' ? 'Người dùng Google' : 'Người dùng Facebook'
      );
      setSandboxOAuth(provider);
      return;
    }
    setBusy(true);
    try {
      await loginWithOAuth(provider);
    } finally {
      setBusy(false);
    }
  };

  const handleSandboxOAuthLogin = async (
    provider: 'google' | 'facebook',
    pickedEmail: string,
    pickedName?: string
  ) => {
    setBusy(true);
    try {
      const ok = await loginWithOAuth(provider, pickedEmail, pickedName);
      if (ok) setSandboxOAuth(null);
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
                onClick={() => {
                  setAuthTab('login');
                  setForgotMode(false);
                }}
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
                onClick={() => {
                  setAuthTab('register');
                  setForgotMode(false);
                }}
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
              {authTab === 'register' && !forgotMode && (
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

              {!forgotMode && (
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] font-bold text-slate-600">
                      Mật khẩu
                    </label>
                    {authTab === 'login' && (
                      <button
                        type="button"
                        onClick={() => setForgotMode(true)}
                        className="text-[11px] font-bold text-[#FF1744] hover:underline"
                      >
                        Quên mật khẩu?
                      </button>
                    )}
                  </div>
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
              )}

              {forgotMode ? (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setForgotMode(false)}
                    className="px-3.5 py-3 rounded-xl border border-slate-300 text-xs font-bold text-slate-700"
                  >
                    Quay lại
                  </button>
                  <button
                    type="submit"
                    disabled={busy}
                    className="flex-1 py-3 rounded-xl bg-[#FF1744] hover:bg-[#D5002F] disabled:opacity-60 text-white text-xs font-extrabold"
                  >
                    Gửi khôi phục mật khẩu
                  </button>
                </div>
              ) : (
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
              )}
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
                onClick={() => void handleOAuthClick('google')}
                className="py-2.5 px-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-extrabold flex items-center justify-center gap-2 transition-colors"
              >
                <GoogleIcon />
                <span>Google</span>
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => void handleOAuthClick('facebook')}
                className="py-2.5 px-3 rounded-xl border border-[#1877F2]/30 bg-[#1877F2]/5 hover:bg-[#1877F2]/10 text-[#1877F2] text-xs font-extrabold flex items-center justify-center gap-2 transition-colors"
              >
                <FacebookIcon />
                <span>Facebook</span>
              </button>
            </div>

            {/* Sandbox OAuth Account Picker */}
            {isTestSandbox && sandboxOAuth && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-3 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-slate-900">
                    Chọn tài khoản {sandboxOAuth === 'google' ? 'Google' : 'Facebook'} (Sandbox)
                  </span>
                  <button
                    type="button"
                    onClick={() => setSandboxOAuth(null)}
                    className="p-1 rounded-lg text-slate-500 hover:bg-amber-100"
                    aria-label="Đóng chọn tài khoản"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                {sandboxAccounts.length > 0 && (
                  <div className="space-y-1">
                    <div className="text-[10px] font-bold text-slate-500 uppercase">
                      Tài khoản đã tạo trên máy:
                    </div>
                    {sandboxAccounts.map((acc) => {
                      const provEmail = acc.oauthEmails?.[sandboxOAuth] || acc.email;
                      const isLinked = acc.linkedProviders.includes(sandboxOAuth);
                      return (
                        <button
                          key={acc.id}
                          type="button"
                          onClick={() =>
                            void handleSandboxOAuthLogin(sandboxOAuth, provEmail, acc.fullName)
                          }
                          className="w-full text-left px-2.5 py-2 rounded-xl bg-white border border-amber-200 hover:border-[#FF1744] flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-900 truncate">
                              {acc.fullName}
                            </div>
                            <div className="text-[10px] text-slate-500 truncate">
                              {provEmail}
                            </div>
                          </div>
                          <span
                            className={`text-[10px] font-extrabold px-2 py-0.5 rounded-md shrink-0 ${
                              isLinked
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {isLinked ? 'Đã liên kết' : 'Liên kết & vào'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                <div className="space-y-1.5 pt-1 border-t border-amber-200/80">
                  <div className="text-[10px] font-bold text-slate-600">
                    Hoặc nhập email {sandboxOAuth === 'google' ? 'Google' : 'Facebook'} mới:
                  </div>
                  <input
                    type="email"
                    placeholder="Email tài khoản..."
                    value={sandboxEmail}
                    onChange={(e) => setSandboxEmail(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold outline-none"
                  />
                  <input
                    type="text"
                    placeholder="Tên hiển thị..."
                    value={sandboxName}
                    onChange={(e) => setSandboxName(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold outline-none"
                  />
                  <button
                    type="button"
                    disabled={busy || !sandboxEmail.trim()}
                    onClick={() =>
                      void handleSandboxOAuthLogin(sandboxOAuth, sandboxEmail, sandboxName)
                    }
                    className="w-full py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold"
                  >
                    Tiếp tục với {sandboxOAuth === 'google' ? 'Google' : 'Facebook'}
                  </button>
                </div>
              </div>
            )}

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
