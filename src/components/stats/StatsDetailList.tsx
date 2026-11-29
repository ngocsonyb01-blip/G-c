import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { SHIFTS } from '../../data/constants';
import { FairnessStat, Person } from '../../types/duty.types';

export interface StatsSection {
  title: string;
  rows: FairnessStat[];
}

interface StatsDetailListProps {
  rows: FairnessStat[];
  sections?: StatsSection[];
  personnel?: Person[];
  showMonthsActive?: boolean;
}

export const StatsDetailList: React.FC<StatsDetailListProps> = ({
  rows,
  sections,
  personnel = [],
  showMonthsActive = true,
}) => {
  const [expandedName, setExpandedName] = useState<string | null>(null);

  const fullNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    personnel.forEach((p) => {
      if (p.fullName && p.fullName !== p.name) {
        map[p.name] = p.fullName;
      }
    });
    return map;
  }, [personnel]);

  const badges = {
    high: 'bg-rose-100 text-[#FF1744] border-rose-200',
    mid: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    low: 'bg-amber-100 text-amber-800 border-amber-200',
    none: 'bg-slate-100 text-slate-400 border-slate-200',
  };

  const renderRow = (r: FairnessStat, idx: number) => {
    const isOpen = expandedName === r.name;
    const diffStr = r.diffExpected > 0 ? `+${r.diffExpected}` : `${r.diffExpected}`;
    const displayName = fullNameMap[r.name] || r.name;
    const hasAlias = Boolean(fullNameMap[r.name]);

    return (
      <div key={r.name} className="bg-white">
        <button
          type="button"
          onClick={() => setExpandedName(isOpen ? null : r.name)}
          className="w-full px-3.5 py-3 flex items-center justify-between gap-2 text-left hover:bg-slate-50 transition-colors"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-5 text-center text-[11px] font-bold text-slate-400 tabular-nums">
              {idx + 1}
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-nowrap min-w-0">
                <span className="font-extrabold text-sm text-[#111318] truncate min-w-0">
                  {displayName}
                </span>
                {hasAlias && (
                  <span className="shrink-0 px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-bold whitespace-nowrap">
                    {r.name}
                  </span>
                )}
              </div>
              <div className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-500 flex-nowrap">
                <span
                  className={`shrink-0 px-1.5 py-0.5 rounded-full text-[9px] font-bold border whitespace-nowrap ${badges[r.levelCode]}`}
                >
                  {r.level}
                </span>
                <span className="truncate">
                  {showMonthsActive ? `${r.monthsActive} tháng CT • ` : ''}
                  Sớm {r.early} / Khuya {r.late} • T6+T7: {r.friSat}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="text-right">
              <div className="text-xs font-black text-[#111318] tabular-nums">
                {showMonthsActive
                  ? `${r.total} ca / ${String(r.activeDays).padStart(2, '0')} đêm / ${String(r.monthsActive).padStart(2, '0')} tháng`
                  : `${r.total} ca`}
              </div>
              <div className="text-[11px] font-bold text-slate-500 tabular-nums">
                HS: <span className="text-[#FF1744]">{r.heSo.toFixed(2)}</span> ({diffStr})
              </div>
            </div>
            {isOpen ? (
              <ChevronUp className="w-4 h-4 text-slate-400" />
            ) : (
              <ChevronDown className="w-4 h-4 text-slate-400" />
            )}
          </div>
        </button>

        {isOpen && (
          <div className="px-3.5 pb-3 pt-1 bg-slate-50/70 border-t border-slate-100">
            <div className="grid grid-cols-3 gap-1.5">
              {SHIFTS.map((sh) => (
                <div
                  key={sh.id}
                  className="bg-white rounded-xl border border-slate-200 px-2.5 py-1.5 flex items-center justify-between text-xs"
                >
                  <span className="font-semibold text-slate-500">{sh.label}</span>
                  <span className="font-black text-[#111318] tabular-nums">
                    {r.shifts[sh.id]}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  if (sections && sections.length > 0) {
    return (
      <div>
        {sections.map(
          (sec) =>
            sec.rows.length > 0 && (
              <div key={sec.title}>
                <div className="px-3.5 py-2 bg-slate-100/90 border-y border-slate-200 text-[11px] font-extrabold text-slate-600 uppercase tracking-wider flex items-center justify-between">
                  <span>{sec.title}</span>
                  <span>{sec.rows.length} người</span>
                </div>
                <div className="divide-y divide-slate-100">
                  {sec.rows.map((r, idx) => renderRow(r, idx))}
                </div>
              </div>
            )
        )}
      </div>
    );
  }

  return (
    <div className="divide-y divide-slate-100">
      {rows.map((r, idx) => renderRow(r, idx))}
    </div>
  );
};
