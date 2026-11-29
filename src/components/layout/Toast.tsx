import React from 'react';
import { useDutyStore } from '../../store/useDutyStore';

export const Toast: React.FC = () => {
  const toast = useDutyStore((s) => s.toast);
  if (!toast) return null;

  const toneMap = {
    success: 'bg-[#111318] text-white border-emerald-400/50',
    info: 'bg-[#111318] text-white border-sky-400/50',
    warning: 'bg-amber-500 text-[#111318] border-amber-600',
    error: 'bg-[#FF1744] text-white border-rose-300',
  };

  return (
    <div
      key={toast.id}
      className={`fixed top-16 left-1/2 z-[70] px-4 py-2 rounded-2xl border shadow-xl text-xs font-bold toast-animate pointer-events-none max-w-[90vw] truncate ${toneMap[toast.type]}`}
    >
      {toast.message}
    </div>
  );
};
