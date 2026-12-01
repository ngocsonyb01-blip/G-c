import React, { useEffect, useState } from 'react';
import { useDutyStore } from '../../store/useDutyStore';
import { BottomSheet } from '../common/BottomSheet';

export const AdminLoginSheet: React.FC = () => {
  const activeModal = useDutyStore((s) => s.activeModal);
  const closeModal = useDutyStore((s) => s.closeModal);
  const submitAdminLogin = useDutyStore((s) => s.submitAdminLogin);

  const [code, setCode] = useState('');
  const [step, setStep] = useState<'code' | 'secret'>('code');
  const [secret, setSecret] = useState('');

  useEffect(() => {
    if (activeModal !== 'adminLogin') {
      setStep('code');
      setCode('');
      setSecret('');
    }
  }, [activeModal]);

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
    <BottomSheet
      open={activeModal === 'adminLogin'}
      onClose={closeModal}
      title={step === 'secret' ? 'Xác thực lớp 2' : 'Đăng nhập tài khoản'}
      subtitle={
        step === 'secret'
          ? 'Nhập mật mã bảo mật để hoàn tất đăng nhập'
          : 'Nhập mã số để xem lịch trực cá nhân'
      }
    >
      <form onSubmit={handleSubmit} className="p-5 space-y-3.5">
        {step === 'code' ? (
          <>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Mã số đăng nhập
              </label>
              <input
                type="password"
                inputMode="numeric"
                autoFocus
                placeholder="Nhập mã số của bạn..."
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-bold outline-none focus:ring-2 focus:ring-[#FF1744]"
              />
            </div>

            <div className="text-[11px] text-slate-500 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
              Nhập số thứ tự (STT) của bạn trong danh sách quân số để đánh dấu ca gác.
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={closeModal}
                className="flex-1 py-2.5 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-xl bg-[#FF1744] hover:bg-[#D5002F] text-white text-xs font-bold shadow-sm"
              >
                Đăng nhập
              </button>
            </div>
          </>
        ) : (
          <>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Mật mã bảo mật
              </label>
              <input
                type="password"
                autoComplete="off"
                autoFocus
                placeholder="Nhập mật mã..."
                value={secret}
                onChange={(e) => setSecret(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-bold outline-none focus:ring-2 focus:ring-[#FF1744]"
              />
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setStep('code');
                  setSecret('');
                }}
                className="flex-1 py-2.5 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Quay lại
              </button>
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-xl bg-[#FF1744] hover:bg-[#D5002F] text-white text-xs font-bold shadow-sm"
              >
                Xác nhận
              </button>
            </div>
          </>
        )}
      </form>
    </BottomSheet>
  );
};
