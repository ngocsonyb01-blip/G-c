import React, { useEffect, useState } from 'react';
import { getNextMonthInfo, getRecentPersonnelPool } from '../../domain/scheduler.engine';
import { useDutyStore } from '../../store/useDutyStore';
import { BottomSheet } from '../common/BottomSheet';

export const NewSheetModal: React.FC = () => {
  const activeModal = useDutyStore((s) => s.activeModal);
  const closeModal = useDutyStore((s) => s.closeModal);
  const sheets = useDutyStore((s) => s.sheets);
  const newSheetDefaults = useDutyStore((s) => s.newSheetDefaults);
  const personnel = useDutyStore((s) => s.personnel);
  const confirmCreateNewSheet = useDutyStore((s) => s.confirmCreateNewSheet);

  const [monthNum, setMonthNum] = useState(1);
  const [year, setYear] = useState(2027);
  const [startDate, setStartDate] = useState('2027-01-15');
  const [numDays, setNumDays] = useState(6);
  const [mode, setMode] = useState<'auto' | 'blank'>('auto');
  const [selectedNames, setSelectedNames] = useState<string[]>([]);

  const activePersonnel = React.useMemo(
    () => personnel.filter((p) => p.active),
    [personnel]
  );

  useEffect(() => {
    if (activeModal !== 'newSheet') return;
    if (newSheetDefaults) {
      const targetY = newSheetDefaults.year;
      const inYear = sheets.filter((m) => m.year === targetY);
      const nextM =
        newSheetDefaults.monthNum ??
        (inYear.length > 0
          ? Math.min(12, Math.max(...inYear.map((m) => m.monthNum)) + 1)
          : 1);
      setMonthNum(nextM);
      setYear(targetY);
      setStartDate(`${targetY}-${String(nextM).padStart(2, '0')}-15`);
    } else {
      const next = getNextMonthInfo(sheets);
      setMonthNum(next.monthNum);
      setYear(next.year);
      setStartDate(`${next.year}-${String(next.monthNum).padStart(2, '0')}-15`);
    }
    setNumDays(6);
    setMode('auto');
    setSelectedNames(Array.from(getRecentPersonnelPool(sheets, activePersonnel)));
  }, [activeModal, sheets, activePersonnel, newSheetDefaults]);

  const syncDate = (m: number, y: number) => {
    setStartDate(`${y}-${String(m).padStart(2, '0')}-15`);
  };

  const toggleName = (name: string) => {
    setSelectedNames((prev) =>
      prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    confirmCreateNewSheet({
      monthNum,
      year,
      startDate,
      numDays,
      mode,
      selectedNames,
    });
  };

  return (
    <BottomSheet
      open={activeModal === 'newSheet'}
      onClose={closeModal}
      title="Thêm Lịch Tháng Mới"
      subtitle="Chọn người gác trong tháng và cách khởi tạo"
    >
      <form onSubmit={handleSubmit} className="p-4 space-y-3.5">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Tháng</label>
            <select
              value={monthNum}
              onChange={(e) => {
                const m = Number(e.target.value);
                setMonthNum(m);
                syncDate(m, year);
              }}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold outline-none"
            >
              {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                <option key={m} value={m}>
                  Tháng {String(m).padStart(2, '0')}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Năm</label>
            <input
              type="number"
              min={2024}
              max={2035}
              value={year}
              onChange={(e) => {
                const y = Number(e.target.value) || 2027;
                setYear(y);
                syncDate(monthNum, y);
              }}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Từ ngày</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Số đêm</label>
            <input
              type="number"
              min={1}
              max={31}
              value={numDays}
              onChange={(e) => setNumDays(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold outline-none"
            />
          </div>
        </div>

        {/* Personnel checklist for this month */}
        <div className="rounded-2xl border border-slate-200 bg-slate-50/70 overflow-hidden">
          <div className="px-3 py-2 bg-white border-b border-slate-200 flex items-center justify-between">
            <span className="text-xs font-extrabold text-slate-800">
              Người gác tháng này ({selectedNames.length}/{activePersonnel.length})
            </span>
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() =>
                  setSelectedNames(
                    Array.from(getRecentPersonnelPool(sheets, activePersonnel))
                  )
                }
                className="px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-700 text-[10px] font-bold"
              >
                Gần đây
              </button>
              <button
                type="button"
                onClick={() => setSelectedNames(activePersonnel.map((p) => p.name))}
                className="px-2 py-0.5 rounded-lg bg-slate-200 text-slate-700 text-[10px] font-bold"
              >
                Tất cả
              </button>
              <button
                type="button"
                onClick={() => setSelectedNames([])}
                className="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-500 text-[10px] font-bold"
              >
                Bỏ
              </button>
            </div>
          </div>

          <div className="max-h-[160px] overflow-y-auto p-2 grid grid-cols-2 gap-1.5">
            {activePersonnel.map((p) => {
              const checked = selectedNames.includes(p.name);
              const hasFull = p.fullName && p.fullName !== p.name;
              return (
                <label
                  key={p.name}
                  className={`flex items-center gap-2 px-2.5 py-1.5 rounded-xl border text-xs cursor-pointer transition-colors ${
                    checked
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-950 font-bold'
                      : 'bg-white border-slate-200 text-slate-500'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleName(p.name)}
                    className="w-3.5 h-3.5 accent-[#10B981] shrink-0"
                  />
                  <span className="truncate">
                    {hasFull ? `${p.fullName} (${p.name})` : p.name}
                  </span>
                </label>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => setMode('auto')}
            className={`p-2.5 rounded-xl border text-xs font-bold text-left transition-all ${
              mode === 'auto'
                ? 'border-[#FF1744] bg-[#FF1744]/8 text-slate-900'
                : 'border-slate-200 bg-slate-50 text-slate-600'
            }`}
          >
            ⚡ Tự cắt đều
          </button>
          <button
            type="button"
            onClick={() => setMode('blank')}
            className={`p-2.5 rounded-xl border text-xs font-bold text-left transition-all ${
              mode === 'blank'
                ? 'border-[#10B981] bg-[#10B981] text-white'
                : 'border-slate-200 bg-slate-50 text-slate-600'
            }`}
          >
            📝 Bảng trống
          </button>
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
            Tạo lịch tháng
          </button>
        </div>
      </form>
    </BottomSheet>
  );
};
