import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Plus } from 'lucide-react';
import { useDutyStore } from '../../store/useDutyStore';
import { BottomSheet } from '../common/BottomSheet';

export const MonthPickerSheet: React.FC = () => {
  const activeModal = useDutyStore((s) => s.activeModal);
  const closeModal = useDutyStore((s) => s.closeModal);
  const openModal = useDutyStore((s) => s.openModal);
  const sheets = useDutyStore((s) => s.sheets);
  const activeSheetId = useDutyStore((s) => s.activeSheetId);
  const setActiveSheet = useDutyStore((s) => s.setActiveSheet);
  const isAdmin = useDutyStore((s) => s.isAdmin);
  const showToast = useDutyStore((s) => s.showToast);

  const activeSheet =
    sheets.find((m) => m.id === activeSheetId) || sheets[sheets.length - 1];

  // Danh sách năm: bắt đầu từ 2026 đến (năm lớn nhất đã có lịch + 1)
  const years = useMemo(() => {
    const maxYear = Math.max(2026, ...sheets.map((m) => m.year));
    const list: number[] = [];
    for (let y = 2026; y <= maxYear + 1; y++) {
      list.push(y);
    }
    return list;
  }, [sheets]);

  const [selectedYear, setSelectedYear] = useState<number>(activeSheet?.year || 2026);
  const longPressRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const didLongPressRef = useRef(false);

  const clearLongPress = () => {
    if (longPressRef.current) {
      clearTimeout(longPressRef.current);
      longPressRef.current = null;
    }
  };

  useEffect(() => {
    if (activeModal === 'monthPicker' && activeSheet) {
      setSelectedYear(activeSheet.year);
    }
  }, [activeModal, activeSheet]);

  const monthMap = useMemo(() => {
    const map = new Map<number, (typeof sheets)[0]>();
    sheets
      .filter((m) => m.year === selectedYear)
      .forEach((m) => map.set(m.monthNum, m));
    return map;
  }, [sheets, selectedYear]);

  return (
    <BottomSheet
      open={activeModal === 'monthPicker'}
      onClose={closeModal}
      title="Chọn năm & tháng lịch gác"
      subtitle={
        isAdmin
          ? `Năm ${selectedYear} • Chạm để xem, nhấn giữ tháng để đổi ngày gác`
          : `Năm ${selectedYear} • Đủ 12 tháng`
      }
    >
      <div className="p-4 space-y-3.5">
        {/* Year selector tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {years.map((y) => {
            const count = sheets.filter((m) => m.year === y).length;
            const isSel = y === selectedYear;
            return (
              <button
                key={y}
                type="button"
                onClick={() => setSelectedYear(y)}
                className={`shrink-0 px-3.5 py-2 rounded-xl text-xs font-extrabold transition-all border ${
                  isSel
                    ? 'bg-[#10B981] text-white border-[#10B981] shadow-xs'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <span>Năm {y}</span>
                <span
                  className={`ml-1.5 text-[10px] font-bold ${
                    isSel ? 'text-emerald-50' : 'text-slate-400'
                  }`}
                >
                  ({count}/12)
                </span>
              </button>
            );
          })}
        </div>

        {/* Always show all 12 months (T01..T12) */}
        <div className="grid grid-cols-3 gap-2">
          {Array.from({ length: 12 }, (_, i) => i + 1).map((mNum) => {
            const m = monthMap.get(mNum);
            const label = `T${String(mNum).padStart(2, '0')}`;

            if (m) {
              const isAct = m.id === activeSheetId;
              const totalShifts = m.days.reduce(
                (sum, d) => sum + d.shifts.filter((s) => !s.locked).length,
                0
              );
              return (
                <button
                  key={m.id}
                  type="button"
                  onPointerDown={() => {
                    if (!isAdmin) return;
                    didLongPressRef.current = false;
                    clearLongPress();
                    longPressRef.current = setTimeout(() => {
                      didLongPressRef.current = true;
                      setActiveSheet(m.id);
                      openModal('changeDates');
                    }, 500);
                  }}
                  onPointerUp={clearLongPress}
                  onPointerLeave={clearLongPress}
                  onPointerCancel={clearLongPress}
                  onContextMenu={(e) => {
                    if (isAdmin) e.preventDefault();
                  }}
                  onClick={() => {
                    if (didLongPressRef.current) {
                      didLongPressRef.current = false;
                      return;
                    }
                    setActiveSheet(m.id);
                    closeModal();
                  }}
                  className={`p-3 rounded-2xl border text-left transition-all relative select-none ${
                    isAct
                      ? 'bg-[#FF1744] text-white border-[#FF1744] shadow-md'
                      : 'bg-slate-50 border-slate-200 text-[#111318] hover:bg-slate-100'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-black">{label}</span>
                    {isAct && <Check className="w-3.5 h-3.5" />}
                  </div>
                  <div
                    className={`text-[10px] font-semibold mt-1 ${
                      isAct ? 'text-white/85' : 'text-slate-500'
                    }`}
                  >
                    {m.days.length} đêm • {totalShifts} ca
                  </div>
                </button>
              );
            }

            // Tháng chưa cắt lịch
            return (
              <button
                key={`${selectedYear}-${mNum}`}
                type="button"
                onClick={() => {
                  if (!isAdmin) {
                    showToast(`Tháng ${label}/${selectedYear} chưa có lịch gác`, 'info');
                    return;
                  }
                  openModal('newSheet', null, { year: selectedYear, monthNum: mNum });
                }}
                className={`p-3 rounded-2xl border border-dashed text-left transition-all ${
                  isAdmin
                    ? 'border-emerald-300 bg-emerald-50/40 hover:bg-emerald-50 text-emerald-900'
                    : 'border-slate-200 bg-slate-50/50 text-slate-400'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-black">{label}</span>
                  {isAdmin && <Plus className="w-3.5 h-3.5 text-[#10B981]" />}
                </div>
                <div className="text-[10px] font-semibold mt-1 opacity-75">
                  {isAdmin ? 'Chạm để lập' : 'Chưa có lịch'}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </BottomSheet>
  );
};
