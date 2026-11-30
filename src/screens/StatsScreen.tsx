import React, { useMemo, useState } from 'react';
import { KpiSummaryGrid } from '../components/stats/KpiSummaryGrid';
import { ChartVariant, StatsBarChart } from '../components/stats/StatsBarChart';
import { StatsDetailList } from '../components/stats/StatsDetailList';
import { sortStatRows } from '../domain/fairness.engine';
import { getAllTimeStats, getMonthStats } from '../domain/stats.engine';
import { useDutyStore } from '../store/useDutyStore';

export const StatsScreen: React.FC = () => {
  const sheets = useDutyStore((s) => s.sheets);
  const personnel = useDutyStore((s) => s.personnel);
  const summarySortBy = useDutyStore((s) => s.summarySortBy);

  const [scope, setScope] = useState<'all' | string>('all');
  const [chartTab, setChartTab] = useState<ChartVariant>('heSo');

  const stats = useMemo(() => {
    if (scope === 'all') return getAllTimeStats(sheets, personnel);
    const target = sheets.find((m) => m.id === scope);
    return target ? getMonthStats(target, personnel) : getAllTimeStats(sheets, personnel);
  }, [scope, sheets, personnel]);

  const sortedRows = useMemo(
    () => sortStatRows(stats.activeRows, summarySortBy),
    [stats.activeRows, summarySortBy]
  );

  const detailSections = useMemo(() => {
    const activeSet = new Set(personnel.filter((p) => p.active).map((p) => p.name));
    const activeGroup = sortedRows.filter((r) => activeSet.has(r.name));
    const inactiveGroup = sortedRows.filter((r) => !activeSet.has(r.name));
    if (inactiveGroup.length === 0) return undefined;
    return [
      { title: `Đang công tác (${activeGroup.length})`, rows: activeGroup },
      { title: `Đã tắt / Không gác (${inactiveGroup.length})`, rows: inactiveGroup },
    ];
  }, [sortedRows, personnel]);

  const chartRows = useMemo(
    () =>
      sortStatRows(
        stats.activeRows,
        chartTab === 'heSo' ? 'rate_desc' : 'total_desc'
      ),
    [stats.activeRows, chartTab]
  );

  return (
    <div className="p-4 space-y-4 screen-enter">
      {/* Scope selector */}
      <div className="bg-white rounded-2xl border border-slate-200 p-2.5 shadow-xs">
        <select
          value={scope}
          onChange={(e) => setScope(e.target.value)}
          className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-xs font-bold text-[#111318] outline-none"
        >
          <option value="all">Toàn kỳ ({sheets.length} tháng)</option>
          {sheets.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
      </div>

      {/* KPI summary */}
      <KpiSummaryGrid
        stats={stats}
        personnel={personnel}
        monthCount={scope === 'all' ? sheets.length : 1}
      />

      {/* Chart card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-xs space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-extrabold text-[#111318] uppercase tracking-wider">
            Biểu đồ phân bổ
          </h3>
          <div className="inline-flex bg-slate-100 p-0.5 rounded-xl">
            {(
              [
                { id: 'heSo', label: 'Hệ số' },
                { id: 'earlyLate', label: 'Sớm/Khuya' },
                { id: 'weekday', label: 'T6/T7' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setChartTab(t.id)}
                className={`px-2.5 py-1 rounded-[9px] text-[10px] font-bold transition-colors ${
                  chartTab === t.id
                    ? 'bg-[#FF1744] text-white'
                    : 'text-slate-600 hover:text-[#111318]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <StatsBarChart rows={chartRows} personnel={personnel} variant={chartTab} />
      </div>

      {/* Detailed expandable list */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-4 py-3 bg-[#10B981] text-white flex items-center justify-between">
          <h3 className="text-xs font-extrabold uppercase tracking-wider">
            Bảng chi tiết ({sortedRows.length} quân số)
          </h3>
          <span className="text-[11px] text-emerald-50">Chạm để mở 6 ca</span>
        </div>
        <StatsDetailList
          rows={sortedRows}
          sections={detailSections}
          personnel={personnel}
          showMonthsActive={scope === 'all'}
        />
      </div>
    </div>
  );
};
