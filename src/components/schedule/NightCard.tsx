import React from 'react';
import { Trash2, Zap } from 'lucide-react';
import { SHIFTS } from '../../data/constants';
import { formatShortVNDate, getDayInfo } from '../../domain/date.utils';
import { getPersonName, isSwappedCell } from '../../domain/shift.utils';
import { DaySchedule, ShiftMeta } from '../../types/duty.types';

interface NightCardProps {
  day: DaySchedule;
  dayIdx: number;
  shiftConfigs?: ShiftMeta[];
  isAdmin: boolean;
  highlightName?: string;
  onEditCell: (dayIdx: number, shiftIdx: number) => void;
  onAutoFillDay: (dayIdx: number) => void;
  onDeleteDay: (dayIdx: number) => void;
}

export const NightCard: React.FC<NightCardProps> = ({
  day,
  dayIdx,
  shiftConfigs,
  isAdmin,
  highlightName,
  onEditCell,
  onAutoFillDay,
  onDeleteDay,
}) => {
  const dInfo = getDayInfo(day.date);
  const shiftList = shiftConfigs && shiftConfigs.length > 0 ? shiftConfigs : SHIFTS;

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
      {/* Night header */}
      <div className="px-3.5 py-2.5 bg-[#10B981] text-white flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className={`px-2 py-0.5 rounded-lg text-[11px] font-extrabold border ${dInfo.badgeClass}`}>
            {dInfo.short}
          </span>
          <span className="font-extrabold text-sm tracking-tight">
            Đêm {formatShortVNDate(day.date)}
          </span>
          {dInfo.isWeekend && (
            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#FF1744]/20 text-rose-200">
              Cuối tuần
            </span>
          )}
        </div>

        {isAdmin && (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onAutoFillDay(dayIdx)}
              title="Tự cắt lại đêm này"
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-amber-300 transition-colors"
            >
              <Zap className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onDeleteDay(dayIdx)}
              title="Xóa đêm này"
              className="p-1.5 rounded-lg bg-white/10 hover:bg-[#FF1744] text-rose-300 hover:text-white transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Shifts */}
      <div className="divide-y divide-slate-100">
        {shiftList.map((sh, sIdx) => {
          const cell = day.shifts[sIdx];
          const isLocked = Boolean(cell?.locked);
          const activeName = isLocked ? '' : getPersonName(cell);
          const swapped = !isLocked && isSwappedCell(cell);
          const isMine = Boolean(highlightName) && activeName === highlightName;

          return (
            <button
              key={sh.id}
              type="button"
              disabled={!isAdmin}
              onClick={() => isAdmin && onEditCell(dayIdx, sIdx)}
              className={`w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left transition-colors ${
                isAdmin ? 'hover:bg-slate-50 active:bg-slate-100 cursor-pointer' : 'cursor-default'
              } ${isLocked ? 'bg-slate-50/80' : isMine ? 'bg-amber-50/90' : ''}`}
            >
              <div className="flex items-center gap-2.5">
                <span
                  className="w-1.5 h-5 rounded-full shrink-0"
                  style={{ backgroundColor: isLocked ? '#CBD5E1' : sh.color }}
                />
                <span className="text-xs font-bold text-slate-500 w-12 tabular-nums">
                  {sh.label}
                </span>
                {isLocked ? (
                  <span className="text-xs font-bold text-slate-400">
                    🔒 Không trực
                  </span>
                ) : (
                  <span
                    className={`text-sm font-bold ${
                      !activeName
                        ? 'text-slate-300'
                        : isMine
                        ? 'px-2 py-0.5 rounded-lg bg-amber-200/80 text-amber-950 font-black'
                        : 'text-[#111318]'
                    }`}
                  >
                    {activeName || '— Trống —'}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {swapped && (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-bold">
                    Thay {cell.assigned}
                  </span>
                )}
                {isAdmin && (
                  <span className="text-[10px] text-slate-400 font-semibold">Sửa</span>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
