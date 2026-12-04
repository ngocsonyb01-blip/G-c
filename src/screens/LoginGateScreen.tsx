import React, { useState } from 'react';
import {
  ArrowLeft,
  KeyRound,
  LogIn,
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

export const LoginGateScreen: React.FC = () => {
  const loginWithEmail = useDutyStore((s) => s.loginWithEmail);
  const registerWithEmail = useDutyStore((s) => s.registerWithEmail);
  const loginWithOAuth = useDutyStore((s) => s.loginWithOAuth);
  const loginWithAccessCode = useDutyStore((s) => s.loginWithAccessCode);
  const requestPasswordReset = useDutyStore((s) => s.requestPasswordReset);
  const submitAdminLogin = useDutyStore((s) => s.submitAdminLogin);

  const [authTab, setAuthTab] = useState<'code' | 'login' | 'register'>('code');
  const [forgotMode, setForgotMode] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [busy, setBusy] = useState(false);

  // Sandbox Google picker
  const [sandboxPickerOpen, setSandboxPickerOpen] = useState(false);
  const [sandboxEmail, setSandboxEmail] = useState('');
  const [sandboxName, setSandboxName] = useState('');
  const [sandboxAccounts, setSandboxAccounts] = useState<SandboxAccountSummary[]>([]);

  // Quick access code state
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

  const handleGoogleClick = async () => {
    if (isTestSandbox) {
      setSandboxAccounts(authService.listSandboxAccounts());
      setSandboxEmail(email.trim() || 'google.user@gmail.com');
      setSandboxName('Người dùng Google');
      setSandboxPickerOpen(true);
      return;
    }
    setBusy(true);
    try {
      await loginWithOAuth('google');
    } finally {
      setBusy(false);
    }
  };

  const handleSandboxGoogleLogin = async (pickedEmail: string, pickedName?: string) => {
    setBusy(true);
    try {
      const ok = await loginWithOAuth('google', pickedEmail, pickedName);
      if (ok) setSandboxPickerOpen(false);
    } finally {
      setBusy(false);
    }
  };

  const handleLegacySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (legacyStep === 'code') {
      const trimmed = code.trim();
      if (!trimmed) return;
      if (trimmed === '0') {
        setSecret('');
        setLegacyStep('secret');
        return;
      }
      setBusy(true);
      try {
        const ok = await loginWithAccessCode(trimmed);
        if (ok) setCode('');
      } finally {
        setBusy(false);
      }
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
    <div className="min-h-[100dvh] bg-[#EAECEF] flex justify-center">
      <div className="w-full max-w-[540px] min-h-[100dvh] bg-[#F8FAFC] shadow-xl relative flex flex-col justify-center px-4 py-8 safe-top safe-bottom">
        <Toast />

        <div className="w-full max-w-[420px] mx-auto space-y-5">
          {/* Minimalist Centered Brand Header */}
          <div className="text-center space-y-2">
            <div className="w-16 h-16 rounded-2xl mx-auto overflow-hidden ring-4 ring-white shadow-md bg-black">
              <img
                src="./app-icon.jpg"
                alt="Gác"
                className="w-full h-full object-cover"
              />
            </div>
            <div>
              <div className="flex items-center justify-center gap-2">
                <h1 className="text-2xl font-black tracking-tight text-slate-900">
                  Gác
                </h1>
                {isTestSandbox && (
                  <span className="px-2 py-0.5 rounded-md bg-amber-400 text-slate-950 text-[10px] font-black uppercase">
                    TEST
                  </span>
                )}
              </div>
              <p className="text-xs font-medium text-slate-500 mt-0.5">
                Quản lý lịch gác
              </p>
            </div>
          </div>

          {/* Clean Elevated Auth Card */}
          <div className="bg-white rounded-[24px] border border-slate-200/80 shadow-[0_8px_30px_rgba(15,23,42,0.06)] p-5 space-y-4">
            {/* Primary Google Sign-In */}
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleGoogleClick()}
              className="w-full py-3 px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 active:scale-[0.99] text-slate-800 text-xs font-extrabold flex items-center justify-center gap-2.5 shadow-xs transition-all"
            >
              <GoogleIcon />
              <span>Tiếp tục với Google</span>
            </button>

            {/* Sandbox Google Account Picker */}
            {isTestSandbox && sandboxPickerOpen && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-3 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-slate-900">
                    Chọn tài khoản Google (Sandbox)
                  </span>
                  <button
                    type="button"
                    onClick={() => setSandboxPickerOpen(false)}
                    className="p-1 rounded-lg text-slate-500 hover:bg-amber-100"
                    aria-label="Đóng"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                {sandboxAccounts.length > 0 && (
                  <div className="space-y-1">
                    {sandboxAccounts.map((acc) => {
                      const provEmail = acc.oauthEmails?.google || acc.email;
                      const isLinked = acc.linkedProviders.includes('google');
                      return (
                        <button
                          key={acc.id}
                          type="button"
                          onClick={() =>
                            void handleSandboxGoogleLogin(provEmail, acc.fullName)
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
                            {isLinked ? 'Đã liên kết' : 'Chọn'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                <div className="space-y-1.5 pt-1 border-t border-amber-200/80">
                  <input
                    type="email"
                    placeholder="Email Google..."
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
                      void handleSandboxGoogleLogin(sandboxEmail, sandboxName)
                    }
                    className="w-full py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold"
                  >
                    Vào bằng Google
                  </button>
                </div>
              </div>
            )}

            {/* Divider */}
            <div className="relative flex items-center">
              <div className="flex-1 border-t border-slate-200/80" />
              <span className="px-2.5 text-[10px] font-bold uppercase text-slate-400">
                hoặc
              </span>
              <div className="flex-1 border-t border-slate-200/80" />
            </div>

            {/* 3-Column Switch: Nhập mã / Đăng nhập / Tạo tài khoản */}
            <div className="grid grid-cols-3 bg-slate-100 p-1 rounded-xl gap-0.5">
              <button
                type="button"
                onClick={() => {
                  setAuthTab('code');
                  setForgotMode(false);
                  setLegacyStep('code');
                }}
                className={`py-2 px-1 rounded-[10px] text-xs font-extrabold transition-all whitespace-nowrap ${
                  authTab === 'code'
                    ? 'bg-white text-[#059669] shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Nhập mã
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthTab('login');
                  setForgotMode(false);
                }}
                className={`py-2 px-1 rounded-[10px] text-xs font-extrabold transition-all whitespace-nowrap ${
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
                className={`py-2 px-1 rounded-[10px] text-xs font-extrabold transition-all whitespace-nowrap ${
                  authTab === 'register'
                    ? 'bg-white text-[#111318] shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Tạo tài khoản
              </button>
            </div>

            {authTab === 'code' ? (
              <form
                onSubmit={(e) => void handleLegacySubmit(e)}
                className="space-y-3"
              >
                {legacyStep === 'code' ? (
                  <>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        Mã đăng nhập được cấp
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        required
                        placeholder="Nhập mã số (vd: 12345 hoặc 1)..."
                        value={code}
                        onChange={(e) => setCode(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 focus:bg-white px-3.5 py-2.5 text-sm font-mono font-bold tracking-widest outline-none focus:ring-2 focus:ring-[#10B981] transition-colors"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={busy}
                      className="w-full py-3 rounded-xl bg-[#10B981] hover:bg-[#059669] disabled:opacity-60 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-sm transition-colors"
                    >
                      <LogIn className="w-4 h-4" />
                      <span>Vào xem lịch</span>
                    </button>
                  </>
                ) : (
                  <>
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                      <KeyRound className="w-3.5 h-3.5 text-[#FF1744]" />
                      <span>Mật mã Admin</span>
                    </div>
                    <input
                      type="password"
                      autoComplete="off"
                      autoFocus
                      placeholder="Nhập mật mã..."
                      value={secret}
                      onChange={(e) => setSecret(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-bold tracking-widest outline-none focus:ring-2 focus:ring-[#FF1744]"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setLegacyStep('code');
                          setSecret('');
                        }}
                        className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 flex items-center gap-1"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        <span>Quay lại</span>
                      </button>
                      <button
                        type="submit"
                        className="flex-1 py-2.5 rounded-xl bg-[#FF1744] text-white text-xs font-extrabold"
                      >
                        Xác nhận
                      </button>
                    </div>
                  </>
                )}
              </form>
            ) : (
              <form onSubmit={handleAuthSubmit} className="space-y-3">
              {authTab === 'register' && !forgotMode && (
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Họ và tên
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Nguyễn Văn An"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 focus:bg-white px-3.5 py-2.5 text-sm font-semibold outline-none focus:ring-2 focus:ring-[#FF1744] transition-colors"
                  />
                </div>
              )}

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Email
                </label>
                <input
                  type="email"
                  required
                  placeholder="ten@gmail.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 focus:bg-white px-3.5 py-2.5 text-sm font-semibold outline-none focus:ring-2 focus:ring-[#FF1744] transition-colors"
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
                    placeholder="••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 focus:bg-white px-3.5 py-2.5 text-sm font-semibold outline-none focus:ring-2 focus:ring-[#FF1744] transition-colors"
                  />
                </div>
              )}

              {forgotMode ? (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setForgotMode(false)}
                    className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700"
                  >
                    Quay lại
                  </button>
                  <button
                    type="submit"
                    disabled={busy}
                    className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-[#FF1744] to-[#E11D48] disabled:opacity-60 text-white text-xs font-extrabold"
                  >
                    Khôi phục mật khẩu
                  </button>
                </div>
              ) : (
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-[#FF1744] to-[#E11D48] hover:opacity-95 disabled:opacity-60 text-white text-xs font-extrabold shadow-sm transition-opacity"
                >
                  {authTab === 'login' ? 'Đăng nhập' : 'Đăng ký'}
                </button>
              )}
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
