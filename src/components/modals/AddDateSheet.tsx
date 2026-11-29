import React, { useEffect, useState } from 'react';
import { addDaysISO } from '../../domain/date.utils';
import { useDutyStore } from '../../store/useDutyStore';
import { BottomSheet } from '../common/BottomSheet';

export const AddDateSheet: React.FC = () => {
  const activeModal = useDutyStore((s) => s.activeModal);
  const closeModal = useDutyStore((s) => s.closeModal);
  const sheets = useDutyStore((s) => s.sheets);
  const activeSheetId = useDutyStore((s) => s.activeSheetId);
  const confirmAddDate = useDutyStore((s) => s.confirmAddDate);

  const sheet = sheets.find((m) => m.id === activeSheetId) || sheets[sheets.length - 1];
  const [dateIso, setDateIso] = useState('');
  const [autoFill, setAutoFill] = useState(true);

  useEffect(() => {
    if (activeModal !== 'addDate' || !sheet) return;
    const lastDay = sheet.days[sheet.days.length - 1];
    const def = lastDay
      ? addDaysISO(lastDay.date, 1)
      : `${sheet.year}-${String(sheet.monthNum).padStart(2, '0')}-01`;
    setDateIso(def);
    setAutoFill(true);
  }, [activeModal, sheet]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sheet || !dateIso) return;
    confirmAddDate(sheet.id, dateIso, autoFill);
  };

  return (
    <BottomSheet
      open={activeModal === 'addDate'}
      onClose={closeModal}
      title={sheet ? `Thêm đêm • ${sheet.shortName}` : 'Thêm đêm gác'}
    >
      <form onSubmit={handleSubmit} className="p-5 space-y-3.5">
        <div>
          <label className="block text-xs font-bold text-slate-600 mb-1">Ngày gác</label>
          <input
            type="date"
            value={dateIso}
            onChange={(e) => setDateIso(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-semibold outline-none focus:ring-2 focus:ring-[#FF1744]"
          />
        </div>

        <label className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
          <input
            type="checkbox"
            checked={autoFill}
            onChange={(e) => setAutoFill(e.target.checked)}
            className="w-4 h-4 accent-[#FF1744]"
          />
          <span className="text-xs font-bold text-[#111318]">
            Tự điền 6 người ưu tiên (theo Hệ số)
          </span>
        </label>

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
            Thêm đêm
          </button>
        </div>
      </form>
    </BottomSheet>
  );
};
