import React, { useState } from 'react';
import { ArrowLeft, KeyRound, LogIn } from 'lucide-react';
import { Toast } from '../components/layout/Toast';
import { useDutyStore } from '../store/useDutyStore';

export const LoginGateScreen: React.FC = () => {
  const submitAdminLogin = useDutyStore((s) => s.submitAdminLogin);
  const syncStatus = useDutyStore((s) => s.syncStatus);
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'code' | 'secret'>('code');
  const [secret, setSecret] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (step === 'code') {
      if (code.trim() === '0') {
        setSecret('');
        setStep('secret');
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
      setStep('code');
    }
  };

  return (
    <div className="min-h-[100dvh] bg-[#E9EBEF] flex justify-center">
      <div className="w-full max-w-[540px] min-h-[100dvh] bg-[#F6F6F8] shadow-xl relative flex flex-col justify-between safe-top safe-bottom">
        <Toast />

        {/* Top Red Hero */}
        <div className="bg-[#FF1744] text-white px-6 pt-12 pb-16 rounded-b-[36px] shadow-md text-center">
          <div className="w-20 h-20 rounded-full mx-auto overflow-hidden border-[3px] border-white/80 shadow-lg bg-black">
            <img
              src="./app-icon.jpg"
              alt="Gác"
              className="w-full h-full object-cover"
            />
          </div>
          <h1 className="text-2xl font-black tracking-tight mt-4">Gác</h1>
          <p className="text-xs text-white/90 font-medium mt-1">
            Hệ thống quản lý lịch gác &amp; chấm công đơn vị
          </p>
        </div>

        {/* Login Card */}
        <div className="px-5 -mt-10 flex-1">
          <form
            onSubmit={handleSubmit}
            className="bg-white rounded-[24px] border border-slate-200/90 shadow-lg p-6 space-y-4"
          >
            {step === 'code' ? (
              <>
                <div>
                  <h2 className="text-base font-extrabold text-slate-900">
                    Đăng nhập để tiếp tục
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Nhập mã số cá nhân của bạn để xem lịch gác và thống kê.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1.5">
                    Mã số đăng nhập
                  </label>
                  <input
                    key="login-code-input"
                    type="password"
                    inputMode="numeric"
                    autoFocus
                    placeholder="Nhập mã số..."
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-4 py-3 text-base font-bold tracking-widest outline-none focus:ring-2 focus:ring-[#FF1744]"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-3 rounded-xl bg-[#10B981] hover:bg-[#059669] text-white text-sm font-extrabold flex items-center justify-center gap-2 shadow-sm transition-colors"
                >
                  <LogIn className="w-4 h-4" />
                  <span>Đăng nhập</span>
                </button>
              </>
            ) : (
              <>
                <div>
                  <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-1.5">
                    <KeyRound className="w-4 h-4 text-[#FF1744]" />
                    Xác thực lớp 2
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Vui lòng nhập mật mã bảo mật để hoàn tất đăng nhập.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1.5">
                    Mật mã bảo mật
                  </label>
                  <input
                    key="login-secret-input"
                    type="password"
                    autoComplete="off"
                    autoFocus
                    placeholder="Nhập mật mã..."
                    value={secret}
                    onChange={(e) => setSecret(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-4 py-3 text-base font-bold tracking-widest outline-none focus:ring-2 focus:ring-[#FF1744]"
                  />
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setStep('code');
                      setSecret('');
                    }}
                    className="px-4 py-3 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Quay lại</span>
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-3 rounded-xl bg-[#FF1744] hover:bg-[#D5002F] text-white text-sm font-extrabold flex items-center justify-center gap-2 shadow-sm transition-colors"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>Xác nhận</span>
                  </button>
                </div>
              </>
            )}

            <div className="pt-1 flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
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
                {syncStatus === 'synced'
                  ? 'Đã kết nối máy chủ'
                  : syncStatus === 'syncing'
                  ? 'Đang kết nối máy chủ...'
                  : 'Chế độ ngoại tuyến'}
              </span>
            </div>
          </form>
        </div>

        <div className="py-5 text-center text-[11px] text-slate-400 font-medium">
          Phiên bản 1.0 • Đồng bộ nội bộ đơn vị
        </div>
      </div>
    </div>
  );
};
