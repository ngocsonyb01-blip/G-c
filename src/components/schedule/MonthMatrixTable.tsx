import React from 'react';
import { formatShortVNDate, getDayInfo } from '../../domain/date.utils';
import { getMonthSelectableNames, getPersonName, getSheetShifts, isSwappedCell } from '../../domain/shift.utils';
import { MonthSheet, Person } from '../../types/duty.types';

interface MonthMatrixTableProps {
  sheet: MonthSheet;
  personnel: Person[];
  isAdmin: boolean;
  quickEditMode: boolean;
  brushPerson?: string | null;
  highlightName?: string;
  onEditCell: (dayIdx: number, shiftIdx: number) => void;
  onQuickInlineChange: (dayIdx: number, shiftIdx: number, newName: string) => void;
  onPaintCell?: (dayIdx: number, shiftIdx: number) => void;
}

export const MonthMatrixTable: React.FC<MonthMatrixTableProps> = ({
  sheet,
  personnel,
  isAdmin,
  quickEditMode,
  brushPerson,
  highlightName,
  onEditCell,
  onQuickInlineChange,
  onPaintCell,
}) => {
  const selectableNames = React.useMemo(
    () => getMonthSelectableNames(sheet, personnel),
    [sheet, personnel]
  );

  const fitMobile = sheet.days.length <= 7;
  const shiftList = React.useMemo(() => getSheetShifts(sheet), [sheet]);

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
      <div className={fitMobile && !quickEditMode ? 'w-full' : 'overflow-x-auto'}>
        <table
          className={`w-full border-collapse ${
            fitMobile && !quickEditMode ? 'table-fixed' : 'text-xs'
          }`}
        >
          <thead>
            <tr className="bg-[#10B981] text-white">
              <th
                className={`sticky-col bg-[#10B981] text-center font-extrabold border-r border-emerald-400/50 whitespace-nowrap ${
                  fitMobile && !quickEditMode
                    ? 'w-[44px] px-1 py-2 text-[10px]'
                    : 'min-w-[58px] px-2 py-2.5 text-[11px]'
                }`}
              >
                Ca
              </th>
              {sheet.days.map((d) => {
                const dInfo = getDayInfo(d.date);
                return (
                  <th
                    key={d.date}
                    className={`text-center border-r border-emerald-400/40 last:border-r-0 ${
                      fitMobile && !quickEditMode
                        ? 'px-0.5 py-1.5'
                        : 'min-w-[68px] px-1.5 py-2'
                    }`}
                  >
                    <div className="flex flex-col items-center leading-tight gap-0.5">
                      <span
                        className={`px-1 py-0.2 rounded text-[8.5px] font-extrabold border ${dInfo.badgeClass}`}
                      >
                        {dInfo.short}
                      </span>
                      <span className="text-[10px] font-extrabold tracking-tighter tabular-nums">
                        {formatShortVNDate(d.date)}
                      </span>
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {shiftList.map((sh, sIdx) => (
              <tr key={sh.id} className="hover:bg-emerald-50/30 transition-colors">
                <td
                  className={`sticky-col border-r border-slate-200/80 font-extrabold whitespace-nowrap text-center ${
                    fitMobile && !quickEditMode
                      ? 'px-0.5 py-2 text-[10px]'
                      : 'px-2 py-2.5 text-[11px]'
                  } ${
                    sh.period === 'early'
                      ? 'bg-emerald-50/90 text-emerald-900'
                      : 'bg-rose-50/90 text-[#FF1744]'
                  }`}
                >
                  <span className="tabular-nums tracking-tighter">{sh.label}</span>
                </td>
                {sheet.days.map((d, dIdx) => {
                  const cell = d.shifts[sIdx];
                  const dInfo = getDayInfo(d.date);
                  const isLocked = Boolean(cell?.locked);
                  const activeName = isLocked ? '' : getPersonName(cell);
                  const swapped = !isLocked && isSwappedCell(cell);
                  const isMine = Boolean(highlightName) && activeName === highlightName;

                  if (isLocked) {
                    return (
                      <td
                        key={`${d.date}-${sh.id}`}
                        onClick={() => isAdmin && onEditCell(dIdx, sIdx)}
                        className={`px-0.5 py-2 text-center border-r border-slate-100 last:border-r-0 bg-slate-100/80 text-slate-400 text-[10px] font-bold ${
                          isAdmin ? 'cursor-pointer hover:bg-slate-200/70' : ''
                        }`}
                      >
                        🔒
                      </td>
                    );
                  }

                  if (isAdmin && quickEditMode) {
                    return (
                      <td
                        key={`${d.date}-${sh.id}`}
                        className={`p-1 border-r border-slate-100 last:border-r-0 ${
                          isMine ? 'bg-amber-100/90' : dInfo.colBg
                        }`}
                      >
                        <select
                          value={activeName}
                          onChange={(e) => onQuickInlineChange(dIdx, sIdx, e.target.value)}
                          className={`w-full rounded-lg border px-1 py-1 text-[10px] bg-white outline-none ${
                            isMine
                              ? 'border-amber-400 text-amber-950 font-black'
                              : 'border-slate-300 text-slate-800 font-semibold'
                          }`}
                        >
                          <option value="">—</option>
                          {selectableNames.map((name) => (
                            <option key={name} value={name}>
                              {name}
                            </option>
                          ))}
                          {activeName && !selectableNames.includes(activeName) && (
                            <option value={activeName}>{activeName}</option>
                          )}
                        </select>
                      </td>
                    );
                  }

                  return (
                    <td
                      key={`${d.date}-${sh.id}`}
                      onClick={() => {
                        if (!isAdmin) return;
                        if (brushPerson && onPaintCell) {
                          onPaintCell(dIdx, sIdx);
                        } else {
                          onEditCell(dIdx, sIdx);
                        }
                      }}
                      className={`px-0.5 py-2 text-center border-r border-slate-100 last:border-r-0 ${
                        isAdmin
                          ? brushPerson
                            ? 'cursor-crosshair hover:bg-rose-50'
                            : 'cursor-pointer hover:bg-[#FF1744]/5'
                          : ''
                      } ${isMine ? 'bg-amber-100/90' : dInfo.colBg}`}
                    >
                      <div
                        className={`leading-tight tracking-tighter truncate ${
                          fitMobile ? 'text-[9.5px] sm:text-[11px]' : 'text-[10.5px]'
                        } ${
                          isMine
                            ? 'font-black text-amber-950'
                            : 'font-bold text-slate-800'
                        }`}
                      >
                        {activeName || <span className="text-slate-300">—</span>}
                      </div>
                      {swapped && (
                        <div className="mt-0.5 truncate text-[8px] text-emerald-700 font-bold">
                          ({cell.assigned})
                        </div>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
