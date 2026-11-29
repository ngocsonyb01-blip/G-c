import React, { useMemo, useState } from 'react';
import { parseISODate } from '../../domain/date.utils';
import { getPersonName, getSheetShifts } from '../../domain/shift.utils';
import { MonthSheet } from '../../types/duty.types';

interface MonthCalendarViewProps {
  sheet: MonthSheet;
  isAdmin: boolean;
  highlightName?: string;
  onEditCell: (dayIdx: number, shiftIdx: number) => void;
}

const WEEK_HEADERS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

export const MonthCalendarView: React.FC<MonthCalendarViewProps> = ({
  sheet,
  isAdmin,
  highlightName,
  onEditCell,
}) => {
  const [filterName, setFilterName] = useState<string>('');
  const effectiveFilter = filterName || highlightName || '';
  const shiftList = useMemo(() => getSheetShifts(sheet), [sheet]);

  const peopleInMonth = useMemo(() => {
    const set = new Set<string>();
    sheet.days.forEach((d) =>
      d.shifts.forEach((s) => {
        const n = getPersonName(s);
        if (n) set.add(n);
      })
    );
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'vi'));
  }, [sheet]);

  const calendarCells = useMemo(() => {
    const firstDay = new Date(sheet.year, sheet.monthNum - 1, 1);
    const daysInMonth = new Date(sheet.year, sheet.monthNum, 0).getDate();
    // Monday = 0 ... Sunday = 6
    const startOffset = (firstDay.getDay() + 6) % 7;

    const dayMap = new Map<string, { dayIdx: number; shifts: MonthSheet['days'][0]['shifts'] }>();
    sheet.days.forEach((d, idx) => {
      dayMap.set(d.date, { dayIdx: idx, shifts: d.shifts });
    });

    const cells: Array<{
      dayNum: number | null;
      iso?: string;
      duty?: { dayIdx: number; shifts: MonthSheet['days'][0]['shifts'] };
    }> = [];

    for (let i = 0; i < startOffset; i++) cells.push({ dayNum: null });
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${sheet.year}-${String(sheet.monthNum).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ dayNum: d, iso, duty: dayMap.get(iso) });
    }
    return cells;
  }, [sheet]);

  const [selectedDayIdx, setSelectedDayIdx] = useState<number | null>(null);
  const selectedDay = selectedDayIdx !== null ? sheet.days[selectedDayIdx] : null;

  return (
    <div className="space-y-3">
      {/* Filter chips */}
      <div className="bg-white rounded-2xl border border-slate-200 p-2.5 flex items-center gap-1.5 overflow-x-auto">
        <button
          type="button"
          onClick={() => setFilterName('')}
          className={`shrink-0 px-2.5 py-1 rounded-xl text-[11px] font-bold transition-colors ${
            filterName === ''
              ? 'bg-[#FF1744] text-white'
              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
          }`}
        >
          Tất cả
        </button>
        {peopleInMonth.map((name) => (
          <button
            key={name}
            type="button"
            onClick={() => setFilterName(filterName === name ? '' : name)}
            className={`shrink-0 px-2.5 py-1 rounded-xl text-[11px] font-bold transition-colors ${
              filterName === name
                ? 'bg-[#10B981] text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            {name}
          </button>
        ))}
      </div>

      {/* Calendar grid */}
      <div className="bg-white rounded-2xl border border-slate-200 p-3 shadow-xs">
        <div className="grid grid-cols-7 gap-1 mb-1.5">
          {WEEK_HEADERS.map((h, i) => (
            <div
              key={h}
              className={`text-center text-[10px] font-extrabold py-1 ${
                i === 4 || i === 5 ? 'text-[#FF1744]' : 'text-slate-400'
              }`}
            >
              {h}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1">
          {calendarCells.map((c, idx) => {
            if (!c.dayNum) return <div key={`empty-${idx}`} className="h-12" />;

            const hasDuty = Boolean(c.duty);
            const activeShiftCount = c.duty
              ? c.duty.shifts.filter((s) => !s.locked).length
              : 0;
            const matchedShifts = c.duty
              ? c.duty.shifts
                  .map((s, sIdx) => ({ name: s.locked ? '' : getPersonName(s), sIdx }))
                  .filter((x) => !effectiveFilter || x.name === effectiveFilter)
              : [];
            const isHighlighted =
              hasDuty && (!effectiveFilter || matchedShifts.length > 0);
            const isSelected = c.duty && c.duty.dayIdx === selectedDayIdx;

            return (
              <button
                key={c.iso}
                type="button"
                disabled={!hasDuty}
                onClick={() => c.duty && setSelectedDayIdx(c.duty.dayIdx)}
                className={`h-12 rounded-xl border flex flex-col items-center justify-center p-1 transition-all ${
                  isSelected
                    ? 'bg-[#111318] text-white border-[#111318] shadow-sm'
                    : isHighlighted && effectiveFilter
                    ? 'bg-amber-100 border-amber-400 text-amber-950'
                    : isHighlighted
                    ? 'bg-[#FF1744]/8 border-[#FF1744]/35 text-[#111318] hover:bg-[#FF1744]/15'
                    : hasDuty
                    ? 'bg-slate-50 border-slate-200 text-slate-400'
                    : 'bg-transparent border-transparent text-slate-300 cursor-default'
                }`}
              >
                <span className="text-xs font-extrabold leading-none">{c.dayNum}</span>
                {hasDuty && (
                  <span
                    className={`mt-1 text-[9px] font-bold leading-none truncate max-w-full ${
                      isSelected
                        ? 'text-rose-300'
                        : effectiveFilter && matchedShifts.length > 0
                        ? 'text-amber-900'
                        : 'text-slate-500'
                    }`}
                  >
                    {effectiveFilter && matchedShifts.length > 0
                      ? shiftList[matchedShifts[0].sIdx]?.label || ''
                      : `${activeShiftCount} ca`}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected day detail */}
      {selectedDay && selectedDayIdx !== null && (
        <div className="bg-white rounded-2xl border border-slate-200 p-3 shadow-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold text-[#111318]">
              Chi tiết đêm {parseISODate(selectedDay.date).getDate()}/
              {parseISODate(selectedDay.date).getMonth() + 1}
            </span>
            <button
              type="button"
              onClick={() => setSelectedDayIdx(null)}
              className="text-[11px] font-bold text-slate-400 hover:text-slate-700"
            >
              Đóng
            </button>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {shiftList.map((sh, sIdx) => {
              const cell = selectedDay.shifts[sIdx];
              const isLocked = Boolean(cell?.locked);
              const name = isLocked ? '' : getPersonName(cell);
              const isMatch = !isLocked && effectiveFilter && name === effectiveFilter;
              return (
                <button
                  key={sh.id}
                  type="button"
                  disabled={!isAdmin}
                  onClick={() => isAdmin && onEditCell(selectedDayIdx, sIdx)}
                  className={`px-2.5 py-2 rounded-xl border text-left text-xs flex items-center justify-between ${
                    isLocked
                      ? 'bg-slate-100 border-slate-200 text-slate-400'
                      : isMatch
                      ? 'bg-amber-100 border-amber-400 text-amber-950'
                      : 'bg-slate-50 border-slate-200 text-slate-800'
                  }`}
                >
                  <span className="font-semibold text-slate-500">{sh.label}</span>
                  <span className="font-bold truncate ml-1">
                    {isLocked ? '🔒 Khóa' : name || '—'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
