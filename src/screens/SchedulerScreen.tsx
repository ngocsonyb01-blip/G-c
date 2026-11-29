import React, { useMemo } from 'react';
import { RefreshCw, Save, Sparkles, Eraser } from 'lucide-react';
import { SHIFTS } from '../data/constants';
import { formatShortVNDate, getDayInfo } from '../domain/date.utils';
import { computeFairnessStats } from '../domain/fairness.engine';
import { useDutyStore } from '../store/useDutyStore';

export const SchedulerScreen: React.FC = () => {
  const sheets = useDutyStore((s) => s.sheets);
  const personnel = useDutyStore((s) => s.personnel);
  const draft = useDutyStore((s) => s.schedulerDraft);
  const updateSchedulerMeta = useDutyStore((s) => s.updateSchedulerMeta);
  const toggleSchedulerPerson = useDutyStore((s) => s.toggleSchedulerPerson);
  const selectAllSchedulerPersonnel = useDutyStore((s) => s.selectAllSchedulerPersonnel);
  const selectRecentSchedulerPersonnel = useDutyStore(
    (s) => s.selectRecentSchedulerPersonnel
  );
  const setBrushPerson = useDutyStore((s) => s.setBrushPerson);
  const paintDraftCell = useDutyStore((s) => s.paintDraftCell);
  const updateDraftCell = useDutyStore((s) => s.updateDraftCell);
  const generateFairSchedule = useDutyStore((s) => s.generateFairSchedule);
  const generateRotatingSchedule = useDutyStore((s) => s.generateRotatingSchedule);
  const initBlankDraft = useDutyStore((s) => s.initBlankDraft);
  const saveDraftToMonthSheet = useDutyStore((s) => s.saveDraftToMonthSheet);

  const ranked = useMemo(() => {
    const activeSet = new Set(personnel.filter((p) => p.active).map((p) => p.name));
    const cumStats = computeFairnessStats(sheets, personnel);
    return [...cumStats.rows]
      .filter((r) => activeSet.has(r.name))
      .sort((a, b) => {
        const ra = a.total > 0 ? a.ratePct : 95;
        const rb = b.total > 0 ? b.ratePct : 95;
        return ra - rb || a.latePct - b.latePct || a.name.localeCompare(b.name, 'vi');
      });
  }, [sheets, personnel]);

  const fullNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    personnel.forEach((p) => {
      if (p.fullName && p.fullName !== p.name) map[p.name] = p.fullName;
    });
    return map;
  }, [personnel]);

  const { draftTally, filledCount, totalSlots } = useMemo(() => {
    const tally: Record<string, { total: number; late: number; friSat: number }> = {};
    let filled = 0;
    const slots = draft.generatedDays.length * 6;

    draft.generatedDays.forEach((d) => {
      const dInfo = getDayInfo(d.date);
      d.shifts.forEach((s, sIdx) => {
        const n = s.assigned;
        if (!n) return;
        filled++;
        if (!tally[n]) tally[n] = { total: 0, late: 0, friSat: 0 };
        tally[n].total++;
        if (SHIFTS[sIdx].period === 'late') tally[n].late++;
        if (dInfo.isWeekend) tally[n].friSat++;
      });
    });

    return {
      draftTally: tally,
      filledCount: filled,
      totalSlots: slots,
    };
  }, [draft.generatedDays]);

  const selectedSet = useMemo(
    () => new Set(draft.selectedPersonnel),
    [draft.selectedPersonnel]
  );

  return (
    <div className="p-4 space-y-4 screen-enter">
      {/* Parameters */}
      <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-xs space-y-3">
        <div className="grid grid-cols-4 gap-2">
          <div>
            <label className="block text-[10px] font-bold text-slate-500 mb-1">Tháng</label>
            <select
              value={draft.targetMonthNum}
              onChange={(e) =>
                updateSchedulerMeta({ targetMonthNum: Number(e.target.value) })
              }
              className="w-full rounded-xl border border-slate-300 bg-white px-2 py-1.5 text-xs font-bold"
            >
              {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                <option key={m} value={m}>
                  T{String(m).padStart(2, '0')}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[10px] font-bold text-slate-500 mb-1">Năm</label>
            <input
              type="number"
              value={draft.targetYear}
              onChange={(e) =>
                updateSchedulerMeta({ targetYear: Number(e.target.value) || 2027 })
              }
              className="w-full rounded-xl border border-slate-300 px-2 py-1.5 text-xs font-bold"
            />
          </div>
          <div className="col-span-2">
            <label className="block text-[10px] font-bold text-slate-500 mb-1">
              Từ ngày
            </label>
            <input
              type="date"
              value={draft.startDate}
              onChange={(e) => updateSchedulerMeta({ startDate: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-2 py-1.5 text-xs font-bold"
            />
          </div>
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-600">Số đêm:</span>
            <input
              type="number"
              min={1}
              max={31}
              value={draft.numDays}
              onChange={(e) =>
                updateSchedulerMeta({
                  numDays: Math.max(1, Math.min(31, Number(e.target.value) || 1)),
                })
              }
              className="w-16 rounded-xl border border-slate-300 px-2.5 py-1.5 text-xs font-bold text-center"
            />
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={generateFairSchedule}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#FF1744] text-white text-xs font-bold shadow-xs hover:bg-[#D5002F]"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Tự cắt đều
            </button>
            <button
              type="button"
              onClick={generateRotatingSchedule}
              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-[#10B981] text-white text-xs font-bold"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Xoay vòng
            </button>
            <button
              type="button"
              onClick={initBlankDraft}
              title="Bảng trống"
              className="p-2 rounded-xl border border-slate-300 bg-white text-slate-700"
            >
              <Eraser className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Priority Roster + Brush */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-3.5 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <span className="text-xs font-extrabold text-[#111318]">
            Quân số CT ({draft.selectedPersonnel.length})
          </span>
          <div className="flex gap-1">
            <button
              type="button"
              onClick={selectRecentSchedulerPersonnel}
              className="px-2 py-1 rounded-lg bg-[#FF1744]/10 text-[#FF1744] text-[10px] font-bold"
            >
              Gần đây
            </button>
            <button
              type="button"
              onClick={() => selectAllSchedulerPersonnel(true)}
              className="px-2 py-1 rounded-lg bg-slate-200 text-slate-700 text-[10px] font-bold"
            >
              Hết
            </button>
            <button
              type="button"
              onClick={() => selectAllSchedulerPersonnel(false)}
              className="px-2 py-1 rounded-lg bg-slate-100 text-slate-500 text-[10px] font-bold"
            >
              Bỏ
            </button>
          </div>
        </div>

        {draft.brushPerson && (
          <div className="px-3.5 py-2 bg-[#FF1744] text-white text-xs flex items-center justify-between">
            <span>
              🖌️ Cọ gán nhanh: <strong>{draft.brushPerson}</strong>
            </span>
            <button
              type="button"
              onClick={() => setBrushPerson(null)}
              className="px-2 py-0.5 rounded bg-white/20 text-[10px] font-bold"
            >
              Tắt
            </button>
          </div>
        )}

        <div className="max-h-[220px] overflow-y-auto divide-y divide-slate-100">
          {ranked.map((r, idx) => {
            const checked = selectedSet.has(r.name);
            const isBrush = draft.brushPerson === r.name;
            const dt = draftTally[r.name] || { total: 0, late: 0, friSat: 0 };

            return (
              <div
                key={r.name}
                className={`px-3 py-2 flex items-center justify-between text-xs ${
                  isBrush
                    ? 'bg-rose-50'
                    : checked
                    ? 'bg-white'
                    : 'bg-slate-50 opacity-50'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleSchedulerPerson(r.name)}
                    className="w-4 h-4 accent-[#FF1744] shrink-0"
                  />
                  <button
                    type="button"
                    onClick={() => setBrushPerson(r.name)}
                    className="font-bold text-[#111318] truncate text-left hover:text-[#FF1744]"
                  >
                    <span className="text-[10px] text-slate-400 mr-1">{idx + 1}.</span>
                    {fullNameMap[r.name] ? `${fullNameMap[r.name]} (${r.name})` : r.name}
                  </button>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[10px] font-bold text-slate-500 tabular-nums">
                    HS {r.total ? r.heSo.toFixed(2) : 'Mới'}
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded-md font-extrabold text-[11px] min-w-[26px] text-center ${
                      dt.total > 0
                        ? 'bg-[#111318] text-white'
                        : 'bg-slate-100 text-slate-400'
                    }`}
                  >
                    +{dt.total}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Status & Save bar */}
      {draft.generatedDays.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-3 shadow-xs space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-[#111318]">
              Đã điền: {filledCount}/{totalSlots} ca
            </span>
            <span className="text-[11px] font-semibold text-emerald-700">
              Không giới hạn số ca/đêm
            </span>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-[11px] border-collapse">
              <thead>
                <tr className="bg-[#111318] text-white">
                  <th className="sticky-col bg-[#111318] px-2 py-2 text-left border-r border-slate-700">
                    Ca
                  </th>
                  {draft.generatedDays.map((d) => {
                    const dInfo = getDayInfo(d.date);
                    return (
                      <th
                        key={d.date}
                        className="px-2 py-2 text-center border-r border-slate-700 min-w-[84px]"
                      >
                        <span className={`px-1 py-0.5 rounded text-[9px] ${dInfo.badgeClass}`}>
                          {dInfo.short}
                        </span>
                        <span className="ml-1 font-bold">{formatShortVNDate(d.date)}</span>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {SHIFTS.map((sh, sIdx) => (
                  <tr key={sh.id}>
                    <td className="sticky-col bg-slate-100 px-2 py-1.5 font-bold text-[#111318] border-r border-slate-200">
                      {sh.label}
                    </td>
                    {draft.generatedDays.map((d, dIdx) => {
                      const val = d.shifts[sIdx].assigned;

                      if (draft.brushPerson) {
                        return (
                          <td
                            key={`${d.date}-${sh.id}`}
                            onClick={() => paintDraftCell(dIdx, sIdx)}
                            className="px-1.5 py-2 text-center border-r border-slate-200 cursor-pointer font-bold hover:bg-slate-50"
                          >
                            {val || '+'}
                          </td>
                        );
                      }

                      return (
                        <td
                          key={`${d.date}-${sh.id}`}
                          className="p-1 border-r border-slate-200"
                        >
                          <select
                            value={val}
                            onChange={(e) => updateDraftCell(dIdx, sIdx, e.target.value)}
                            className="w-full rounded border border-slate-200 bg-white px-1 py-1 text-[11px] font-semibold"
                          >
                            <option value="">—</option>
                            {draft.selectedPersonnel
                              .slice()
                              .sort((a, b) => a.localeCompare(b, 'vi'))
                              .map((p) => (
                                <option key={p} value={p}>
                                  {p}
                                </option>
                              ))}
                          </select>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <button
            type="button"
            onClick={saveDraftToMonthSheet}
            className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-sm"
          >
            <Save className="w-4 h-4" />
            Lưu lịch T{String(draft.targetMonthNum).padStart(2, '0')}/{draft.targetYear}
          </button>
        </div>
      )}
    </div>
  );
};
