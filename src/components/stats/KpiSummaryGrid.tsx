import React, { useMemo } from 'react';
import { Person, StatsSummary } from '../../types/duty.types';

interface KpiSummaryGridProps {
  stats: StatsSummary;
  monthCount: number;
  personnel?: Person[];
}

export const KpiSummaryGrid: React.FC<KpiSummaryGridProps> = ({
  stats,
  monthCount,
  personnel = [],
}) => {
  const fullNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    personnel.forEach((p) => {
      if (p.fullName) map[p.name] = p.fullName;
    });
    return map;
  }, [personnel]);

  const getDisplay = (name: string) => fullNameMap[name] || name;

  return (
    <div className="grid grid-cols-2 gap-2.5">
      <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-xs">
        <div className="text-[11px] font-semibold text-slate-500">
          Tổng ca ({monthCount} tháng)
        </div>
        <div className="text-2xl font-black text-[#111318] mt-0.5 tabular-nums">
          {stats.totalShifts}{' '}
          <span className="text-xs font-semibold text-slate-400">
            ({stats.totalDays} đêm)
          </span>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-xs">
        <div className="text-[11px] font-semibold text-slate-500">TB / tháng CT</div>
        <div className="text-2xl font-black text-[#111318] mt-0.5 tabular-nums">
          {stats.globalAvgPerMonth}{' '}
          <span className="text-xs font-semibold text-slate-400">ca</span>
        </div>
      </div>

      <div className="bg-rose-50/60 rounded-2xl border border-rose-200 p-3.5 shadow-xs">
        <div className="text-[11px] font-bold text-[#FF1744]">Hệ số cao nhất</div>
        <div className="text-sm font-black text-[#111318] mt-0.5 truncate">
          {stats.maxRateRow
            ? `${getDisplay(stats.maxRateRow.name)} (${stats.maxRateRow.heSo.toFixed(2)})`
            : '—'}
        </div>
      </div>

      <div className="bg-amber-50/70 rounded-2xl border border-amber-200 p-3.5 shadow-xs">
        <div className="text-[11px] font-bold text-amber-800">Hệ số thấp nhất</div>
        <div className="text-sm font-black text-[#111318] mt-0.5 truncate">
          {stats.minRateRow
            ? `${getDisplay(stats.minRateRow.name)} (${stats.minRateRow.heSo.toFixed(2)})`
            : '—'}
        </div>
      </div>
    </div>
  );
};
