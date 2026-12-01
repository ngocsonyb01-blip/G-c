import React, { useEffect, useMemo, useState } from 'react';
import { Calendar } from 'lucide-react';
import { useDutyStore } from '../../store/useDutyStore';
import { BottomSheet } from '../common/BottomSheet';

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

function getMonthDatesGrid(year: number, monthNum: number) {
  const firstDay = new Date(year, monthNum - 1, 1);
  const daysInMonth = new Date(year, monthNum, 0).getDate();
  const startOffset = (firstDay.getDay() + 6) % 7;

  const cells: Array<{ iso: string; day: number; isWeekend: boolean } | null> = [];
  for (let i = 0; i < startOffset; i++) {
    cells.push(null);
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = `${year}-${String(monthNum).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const jsDay = new Date(year, monthNum - 1, d).getDay();
    cells.push({ iso, day: d, isWeekend: jsDay === 5 || jsDay === 6 });
  }
  return { cells, daysInMonth };
}

export const ChangeDatesSheet: React.FC = () => {
  const activeModal = useDutyStore((s) => s.activeModal);
  const closeModal = useDutyStore((s) => s.closeModal);
  const isAdmin = useDutyStore((s) => s.isAdmin);
  const sheets = useDutyStore((s) => s.sheets);
  const activeSheetId = useDutyStore((s) => s.activeSheetId);
  const updateSheetDates = useDutyStore((s) => s.updateSheetDates);
  const showToast = useDutyStore((s) => s.showToast);

  const sheet = sheets.find((m) => m.id === activeSheetId) || sheets[sheets.length - 1];

  const [selectedDates, setSelectedDates] = useState<string[]>([]);

  useEffect(() => {
    if (activeModal !== 'changeDates' || !sheet) return;
    setSelectedDates(sheet.days.map((d) => d.date));
  }, [activeModal, sheet]);

  const { cells, daysInMonth } = useMemo(() => {
    if (!sheet) return { cells: [], daysInMonth: 30 };
    return getMonthDatesGrid(sheet.year, sheet.monthNum);
  }, [sheet]);

  if (!isAdmin || !sheet) return null;

  const toggleDate = (iso: string) => {
    setSelectedDates((prev) =>
      prev.includes(iso)
        ? prev.filter((d) => d !== iso)
        : [...prev, iso].sort((a, b) => a.localeCompare(b))
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedDates.length === 0) {
      showToast('Hãy chọn ít nhất 1 ngày gác trên lịch!', 'warning');
      return;
    }
    updateSheetDates(sheet.id, selectedDates);
  };

  return (
    <BottomSheet
      open={activeModal === 'changeDates'}
      onClose={closeModal}
      title={`Đổi ngày gác • ${sheet.name}`}
      subtitle="Bấm chọn lại những ngày phải gác trên lịch"
    >
      <form onSubmit={handleSubmit} className="p-4 space-y-3.5 max-h-[78vh] overflow-y-auto">
        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
          <div className="px-3 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-800">
              <Calendar className="w-3.5 h-3.5 text-[#FF1744]" />
              Ngày gác ({selectedDates.length} ngày)
            </span>
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => setSelectedDates(sheet.days.map((d) => d.date))}
                className="px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-700 text-[10px] font-bold"
              >
                Ban đầu
              </button>
              <button
                type="button"
                onClick={() => {
                  const all = Array.from(
                    { length: daysInMonth },
                    (_, i) =>
                      `${sheet.year}-${String(sheet.monthNum).padStart(2, '0')}-${String(
                        i + 1
                      ).padStart(2, '0')}`
                  );
                  setSelectedDates(all);
                }}
                className="px-2 py-0.5 rounded-lg bg-slate-200 text-slate-700 text-[10px] font-bold"
              >
                Cả tháng
              </button>
              <button
                type="button"
                onClick={() => setSelectedDates([])}
                className="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-500 text-[10px] font-bold"
              >
                Bỏ
              </button>
            </div>
          </div>

          <div className="p-2.5">
            <div className="grid grid-cols-7 gap-1 mb-1">
              {WEEKDAYS.map((wd) => (
                <div
                  key={wd}
                  className="text-center text-[10px] font-extrabold text-slate-400 py-0.5"
                >
                  {wd}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {cells.map((c, idx) => {
                if (!c) return <div key={`empty-${idx}`} />;
                const active = selectedDates.includes(c.iso);
                return (
                  <button
                    key={c.iso}
                    type="button"
                    onClick={() => toggleDate(c.iso)}
                    className={`py-2 rounded-lg text-xs font-bold border transition-all ${
                      active
                        ? 'bg-[#FF1744] text-white border-[#FF1744] shadow-xs'
                        : c.isWeekend
                        ? 'bg-rose-50/50 text-rose-700 border-slate-200 hover:bg-rose-50'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {c.day}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <p className="text-[11px] text-slate-500">
          * Các ca đã xếp từ ngày cũ sẽ tự động chuyển sang ngày mới theo thứ tự; nếu thêm ngày mới, ca trống sẽ chờ bạn cắt lịch.
        </p>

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
            Lưu ngày gác
          </button>
        </div>
      </form>
    </BottomSheet>
  );
};
