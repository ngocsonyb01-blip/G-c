import React, { useState } from 'react';
import { useDutyStore } from '../../store/useDutyStore';
import { BottomSheet } from '../common/BottomSheet';

export const ChangePasswordSheet: React.FC = () => {
  const activeModal = useDutyStore((s) => s.activeModal);
  const closeModal = useDutyStore((s) => s.closeModal);
  const submitChangePassword = useDutyStore((s) => s.submitChangePassword);

  const [oldPass, setOldPass] = useState('');
  const [newPass, setNewPass] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (submitChangePassword(oldPass, newPass)) {
      setOldPass('');
      setNewPass('');
    }
  };

  return (
    <BottomSheet
      open={activeModal === 'changePass'}
      onClose={closeModal}
      title="Đổi mật khẩu Admin"
    >
      <form onSubmit={handleSubmit} className="p-5 space-y-3.5">
        <div>
          <label className="block text-xs font-bold text-slate-600 mb-1">
            Mật khẩu hiện tại
          </label>
          <input
            type="password"
            value={oldPass}
            onChange={(e) => setOldPass(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-[#FF1744]"
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-600 mb-1">
            Mật khẩu mới (tối thiểu 4 ký tự)
          </label>
          <input
            type="password"
            value={newPass}
            onChange={(e) => setNewPass(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-[#FF1744]"
          />
        </div>

        <div className="flex gap-2 pt-1">
          <button
            type="button"
            onClick={closeModal}
            className="flex-1 py-2.5 rounded-xl border border-slate-300 text-xs font-bold text-slate-700"
          >
            Hủy
          </button>
          <button
            type="submit"
            className="flex-1 py-2.5 rounded-xl bg-[#FF1744] text-white text-xs font-bold"
          >
            Lưu mật khẩu
          </button>
        </div>
      </form>
    </BottomSheet>
  );
};
