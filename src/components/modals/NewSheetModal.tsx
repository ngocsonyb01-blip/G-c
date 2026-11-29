import React, { useEffect, useMemo, useState } from 'react';
import { Calendar, Clock } from 'lucide-react';
import { getNextMonthInfo, getRecentPersonnelPool } from '../../domain/scheduler.engine';
import { generateShiftConfigs } from '../../domain/shift.utils';
import { useDutyStore } from '../../store/useDutyStore';
import { BottomSheet } from '../common/BottomSheet';

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

function getMonthDatesGrid(year: number, monthNum: number) {
  const firstDay = new Date(year, monthNum - 1, 1);
  const daysInMonth = new Date(year, monthNum, 0).getDate();
  // Convert JS day (0=Sun..6=Sat) to Mon=0..Sun=6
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

export const NewSheetModal: React.FC = () => {
  const activeModal = useDutyStore((s) => s.activeModal);
  const closeModal = useDutyStore((s) => s.closeModal);
  const sheets = useDutyStore((s) => s.sheets);
  const newSheetDefaults = useDutyStore((s) => s.newSheetDefaults);
  const personnel = useDutyStore((s) => s.personnel);
  const confirmCreateNewSheet = useDutyStore((s) => s.confirmCreateNewSheet);
  const showToast = useDutyStore((s) => s.showToast);

  const [monthNum, setMonthNum] = useState(1);
  const [year, setYear] = useState(2027);
  const [selectedDates, setSelectedDates] = useState<string[]>([]);
  const [startTime, setStartTime] = useState('18:00');
  const [endTime, setEndTime] = useState('06:00');
  const [shiftMinutes, setShiftMinutes] = useState(120);
  const [mode, setMode] = useState<'auto' | 'blank'>('auto');
  const [selectedNames, setSelectedNames] = useState<string[]>([]);

  const activePersonnel = useMemo(
    () => personnel.filter((p) => p.active),
    [personnel]
  );

  const buildDefaultDates = (y: number, m: number) => {
    const daysInM = new Date(y, m, 0).getDate();
    const list: string[] = [];
    for (let d = 13; d <= Math.min(18, daysInM); d++) {
      list.push(`${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
    }
    return list;
  };

  useEffect(() => {
    if (activeModal !== 'newSheet') return;
    let initM: number;
    let initY: number;
    if (newSheetDefaults) {
      initY = newSheetDefaults.year;
      const inYear = sheets.filter((m) => m.year === initY);
      initM =
        newSheetDefaults.monthNum ??
        (inYear.length > 0
          ? Math.min(12, Math.max(...inYear.map((m) => m.monthNum)) + 1)
          : 1);
    } else {
      const next = getNextMonthInfo(sheets);
      initM = next.monthNum;
      initY = next.year;
    }
    setMonthNum(initM);
    setYear(initY);
    setSelectedDates(buildDefaultDates(initY, initM));
    setStartTime('18:00');
    setEndTime('06:00');
    setShiftMinutes(120);
    setMode('auto');
    setSelectedNames(Array.from(getRecentPersonnelPool(sheets, activePersonnel)));
  }, [activeModal, sheets, activePersonnel, newSheetDefaults]);

  const { cells, daysInMonth } = useMemo(
    () => getMonthDatesGrid(year, monthNum),
    [year, monthNum]
  );

  const shiftConfigs = useMemo(
    () => generateShiftConfigs(startTime, endTime, shiftMinutes),
    [startTime, endTime, shiftMinutes]
  );

  const toggleDate = (iso: string) => {
    setSelectedDates((prev) =>
      prev.includes(iso)
        ? prev.filter((d) => d !== iso)
        : [...prev, iso].sort((a, b) => a.localeCompare(b))
    );
  };

  const toggleName = (name: string) => {
    setSelectedNames((prev) =>
      prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedDates.length === 0) {
      showToast('Hãy chọn ít nhất 1 ngày gác trên lịch!', 'warning');
      return;
    }
    confirmCreateNewSheet({
      monthNum,
      year,
      selectedDates,
      shiftConfigs,
      mode,
      selectedNames,
    });
  };

  return (
    <BottomSheet
      open={activeModal === 'newSheet'}
      onClose={closeModal}
      title="Thêm Lịch Tháng Mới"
      subtitle="Bấm chọn ngày trực trên lịch & cấu hình giờ ca"
    >
      <form onSubmit={handleSubmit} className="p-4 space-y-3.5 max-h-[78vh] overflow-y-auto">
        {/* Month & Year */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Tháng</label>
            <select
              value={monthNum}
              onChange={(e) => {
                const m = Number(e.target.value);
                setMonthNum(m);
                setSelectedDates(buildDefaultDates(year, m));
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
                setSelectedDates(buildDefaultDates(y, monthNum));
              }}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold outline-none"
            />
          </div>
        </div>

        {/* Interactive Calendar Picker */}
        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
          <div className="px-3 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-800">
              <Calendar className="w-3.5 h-3.5 text-[#FF1744]" />
              Ngày tham gia gác ({selectedDates.length} ngày)
            </span>
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => setSelectedDates(buildDefaultDates(year, monthNum))}
                className="px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-700 text-[10px] font-bold"
              >
                6 ngày
              </button>
              <button
                type="button"
                onClick={() => {
                  const all = Array.from({ length: daysInMonth }, (_, i) =>
                    `${year}-${String(monthNum).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`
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
                    className={`py-1.5 rounded-lg text-xs font-bold border transition-all ${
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

        {/* Shift time configuration */}
        <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3 space-y-2.5">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-800">
            <Clock className="w-3.5 h-3.5 text-[#10B981]" />
            <span>Khung giờ gác ({shiftConfigs.length} ca/đêm)</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-[10px] font-bold text-slate-500 mb-1">
                Bắt đầu
              </label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-2 py-1.5 text-xs font-bold outline-none"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-500 mb-1">
                Kết thúc
              </label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-2 py-1.5 text-xs font-bold outline-none"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-500 mb-1">
                Mỗi ca
              </label>
              <select
                value={shiftMinutes}
                onChange={(e) => setShiftMinutes(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 bg-white px-2 py-1.5 text-xs font-bold outline-none"
              >
                <option value={60}>60 phút (1h)</option>
                <option value={90}>90 phút (1h30)</option>
                <option value={120}>120 phút (2h)</option>
                <option value={150}>150 phút (2h30)</option>
                <option value={180}>180 phút (3h)</option>
              </select>
            </div>
          </div>
          <div className="flex flex-wrap gap-1">
            {shiftConfigs.map((sh) => (
              <span
                key={sh.label}
                className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border ${
                  sh.period === 'early'
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-rose-50 text-[#FF1744] border-rose-200'
                }`}
              >
                {sh.label}
              </span>
            ))}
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
                Hết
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
          <div className="p-2.5 max-h-36 overflow-y-auto grid grid-cols-2 gap-1.5">
            {activePersonnel.map((p) => {
              const checked = selectedNames.includes(p.name);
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
                    className="w-3.5 h-3.5 accent-[#10B981]"
                  />
                  <span className="truncate">{p.name}</span>
                </label>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <label className="block text-xs font-bold text-slate-600">
            Phương thức khởi tạo
          </label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setMode('auto')}
              className={`p-3 rounded-xl border text-left transition-colors ${
                mode === 'auto'
                  ? 'border-[#FF1744] bg-[#FF1744]/5 text-[#FF1744]'
                  : 'border-slate-200 bg-white text-slate-600'
              }`}
            >
              <div className="text-xs font-extrabold">Tự cắt đều</div>
              <div className="text-[11px] opacity-80">Chia cân đối &amp; công bằng</div>
            </button>
            <button
              type="button"
              onClick={() => setMode('blank')}
              className={`p-3 rounded-xl border text-left transition-colors ${
                mode === 'blank'
                  ? 'border-[#FF1744] bg-[#FF1744]/5 text-[#FF1744]'
                  : 'border-slate-200 bg-white text-slate-600'
              }`}
            >
              <div className="text-xs font-extrabold">Bảng trống</div>
              <div className="text-[11px] opacity-80">Tự điền thủ công</div>
            </button>
          </div>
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
            Tạo bảng lịch
          </button>
        </div>
      </form>
    </BottomSheet>
  );
};
