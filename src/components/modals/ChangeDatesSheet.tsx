import React, { useEffect, useState } from 'react';
import { CalendarRange } from 'lucide-react';
import { addDaysISO, formatShortVNDate, getDayInfo, parseISODate } from '../../domain/date.utils';
import { useDutyStore } from '../../store/useDutyStore';
import { BottomSheet } from '../common/BottomSheet';

export const ChangeDatesSheet: React.FC = () => {
  const activeModal = useDutyStore((s) => s.activeModal);
  const closeModal = useDutyStore((s) => s.closeModal);
  const isAdmin = useDutyStore((s) => s.isAdmin);
  const sheets = useDutyStore((s) => s.sheets);
  const activeSheetId = useDutyStore((s) => s.activeSheetId);
  const updateSheetDates = useDutyStore((s) => s.updateSheetDates);

  const sheet = sheets.find((m) => m.id === activeSheetId) || sheets[sheets.length - 1];

  const [dates, setDates] = useState<string[]>([]);
  const [shiftStartDate, setShiftStartDate] = useState('');

  useEffect(() => {
    if (activeModal !== 'changeDates' || !sheet) return;
    const init = sheet.days.map((d) => d.date);
    setDates(init);
    setShiftStartDate(init[0] || '');
  }, [activeModal, sheet]);

  if (!isAdmin || !sheet) return null;

  const handleShiftAll = () => {
    if (!shiftStartDate || dates.length === 0) return;
    const base = parseISODate(dates[0]);
    const target = parseISODate(shiftStartDate);
    const diffDays = Math.round((target.getTime() - base.getTime()) / 86400000);
    if (diffDays === 0) return;
    setDates(dates.map((iso) => addDaysISO(iso, diffDays)));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateSheetDates(sheet.id, dates);
  };

  return (
    <BottomSheet
      open={activeModal === 'changeDates'}
      onClose={closeModal}
      title={`Đổi ngày gác • ${sheet.name}`}
      subtitle="Giữ nguyên danh sách ca đã xếp, chỉ đổi ngày trực"
    >
      <form onSubmit={handleSubmit} className="p-4 space-y-3.5 max-h-[75vh] overflow-y-auto">
        {dates.length > 0 && (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-900">
              <CalendarRange className="w-3.5 h-3.5 text-[#10B981]" />
              <span>Dịch chuyển cả đợt nhanh (vd 19–21 → 23–25)</span>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={shiftStartDate}
                onChange={(e) => setShiftStartDate(e.target.value)}
                className="flex-1 rounded-xl border border-emerald-300 bg-white px-2.5 py-1.5 text-xs font-bold outline-none"
              />
              <button
                type="button"
                onClick={handleShiftAll}
                className="px-3 py-1.5 rounded-xl bg-[#10B981] hover:bg-[#059669] text-white text-xs font-bold shrink-0"
              >
                Dịch cả đợt
              </button>
            </div>
          </div>
        )}

        <div className="space-y-1.5">
          {dates.map((iso, idx) => {
            const origIso = sheet.days[idx]?.date;
            const dInfo = iso ? getDayInfo(iso) : null;
            return (
              <div
                key={`${origIso}-${idx}`}
                className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2"
              >
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-[#111318]">
                    Đêm {idx + 1}{' '}
                    {origIso && origIso !== iso && (
                      <span className="text-[10px] font-semibold text-amber-600">
                        (cũ: {formatShortVNDate(origIso)})
                      </span>
                    )}
                  </div>
                  {dInfo && (
                    <div className="text-[10px] text-slate-500">
                      {dInfo.short} • {formatShortVNDate(iso)}
                    </div>
                  )}
                </div>

                <input
                  type="date"
                  value={iso}
                  onChange={(e) => {
                    const val = e.target.value;
                    setDates((prev) => prev.map((d, i) => (i === idx ? val : d)));
                  }}
                  className="rounded-xl border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-bold outline-none focus:border-[#FF1744]"
                />
              </div>
            );
          })}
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
            Lưu ngày gác
          </button>
        </div>
      </form>
    </BottomSheet>
  );
};
