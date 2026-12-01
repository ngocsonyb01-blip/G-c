import React from 'react';
import { AlertTriangle, HelpCircle, Trash2 } from 'lucide-react';
import { useDutyStore } from '../../store/useDutyStore';

export const ConfirmDialogModal: React.FC = () => {
  const confirmDialog = useDutyStore((s) => s.confirmDialog);
  const closeConfirm = useDutyStore((s) => s.closeConfirm);

  if (!confirmDialog) return null;

  const tone = confirmDialog.tone || 'primary';

  const iconBg =
    tone === 'danger'
      ? 'bg-rose-50 text-[#FF1744]'
      : tone === 'warning'
      ? 'bg-amber-50 text-amber-600'
      : 'bg-emerald-50 text-[#10B981]';

  const confirmBtnClass =
    tone === 'danger'
      ? 'bg-[#FF1744] hover:bg-[#D5002F] text-white'
      : tone === 'warning'
      ? 'bg-amber-500 hover:bg-amber-600 text-white'
      : 'bg-[#10B981] hover:bg-[#059669] text-white';

  const Icon =
    tone === 'danger'
      ? Trash2
      : tone === 'warning'
      ? AlertTriangle
      : HelpCircle;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/45 backdrop-blur-[2px] overscroll-contain touch-none"
      onClick={closeConfirm}
    >
      <div
        className="w-full max-w-[360px] bg-white rounded-3xl shadow-2xl border border-slate-100 p-5 space-y-4 animate-in fade-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          <div
            className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${iconBg}`}
          >
            <Icon className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-extrabold text-[#111318] leading-snug">
              {confirmDialog.title}
            </h3>
            <p className="mt-1 text-xs text-slate-600 leading-relaxed whitespace-pre-line">
              {confirmDialog.message}
            </p>
          </div>
        </div>

        <div className="flex gap-2 pt-1">
          <button
            type="button"
            onClick={closeConfirm}
            className="flex-1 py-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-700 transition-colors"
          >
            {confirmDialog.cancelLabel || 'Hủy'}
          </button>
          <button
            type="button"
            onClick={() => {
              const action = confirmDialog.onConfirm;
              closeConfirm();
              action();
            }}
            className={`flex-1 py-2.5 rounded-xl text-xs font-bold shadow-xs transition-colors ${confirmBtnClass}`}
          >
            {confirmDialog.confirmLabel || 'Xác nhận'}
          </button>
        </div>
      </div>
    </div>
  );
};
