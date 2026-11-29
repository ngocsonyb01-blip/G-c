import React, { useEffect, useMemo, useState } from 'react';
import { CalendarDays, ChevronDown, ChevronUp } from 'lucide-react';
import { formatShortVNDate, getDayInfo } from '../../domain/date.utils';
import { computeMonthExpectedByPerson } from '../../domain/scheduler.engine';
import { getPersonName } from '../../domain/shift.utils';
import { useDutyStore } from '../../store/useDutyStore';
import { BottomSheet } from '../common/BottomSheet';

export const MonthParticipantsSheet: React.FC = () => {
  const activeModal = useDutyStore((s) => s.activeModal);
  const closeModal = useDutyStore((s) => s.closeModal);
  const isAdmin = useDutyStore((s) => s.isAdmin);
  const sheets = useDutyStore((s) => s.sheets);
  const activeSheetId = useDutyStore((s) => s.activeSheetId);
  const personnel = useDutyStore((s) => s.personnel);
  const updateMonthParticipants = useDutyStore((s) => s.updateMonthParticipants);

  const sheet = sheets.find((m) => m.id === activeSheetId) || sheets[sheets.length - 1];

  const guardedInMonth = useMemo(() => {
    if (!sheet) return [];
    const set = new Set<string>();
    sheet.days.forEach((d) =>
      d.shifts.forEach((cell) => {
        const n = getPersonName(cell);
        if (n) set.add(n);
      })
    );
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'vi'));
  }, [sheet]);

  const activePersonnel = useMemo(
    () => personnel.filter((p) => p.active),
    [personnel]
  );

  const [selectedNames, setSelectedNames] = useState<string[]>([]);
  const [availabilityMap, setAvailabilityMap] = useState<Record<string, string[]>>({});
  const [expandedPerson, setExpandedPerson] = useState<string | null>(null);

  const allDates = useMemo(() => sheet?.days.map((d) => d.date) || [], [sheet]);

  useEffect(() => {
    if (activeModal !== 'monthParticipants' || !sheet) return;
    const activeSet = new Set(activePersonnel.map((p) => p.name));
    if (sheet.participants && sheet.participants.length > 0) {
      setSelectedNames(sheet.participants.filter((n) => activeSet.has(n)));
    } else if (guardedInMonth.length > 0) {
      setSelectedNames(guardedInMonth.filter((n) => activeSet.has(n)));
    } else {
      setSelectedNames(activePersonnel.map((p) => p.name));
    }

    const nextAvail: Record<string, string[]> = {};
    if (sheet.availability) {
      Object.entries(sheet.availability).forEach(([name, dates]) => {
        nextAvail[name] = dates.filter((d) => allDates.includes(d));
      });
    }
    setAvailabilityMap(nextAvail);
    setExpandedPerson(null);
  }, [activeModal, sheet, guardedInMonth, activePersonnel, allDates]);

  const expectedMap = useMemo(() => {
    if (!sheet || sheet.days.length === 0 || selectedNames.length === 0) return {};
    return computeMonthExpectedByPerson(
      selectedNames,
      sheet.days[0].date,
      sheet.days.length,
      sheet.days,
      availabilityMap,
      allDates,
      sheet.shiftConfigs?.length || 6
    );
  }, [sheet, selectedNames, availabilityMap]);

  if (!isAdmin || !sheet) return null;

  const toggleName = (name: string) => {
    setSelectedNames((prev) =>
      prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name]
    );
  };

  const getPersonDates = (name: string): string[] => {
    return availabilityMap[name] ?? allDates;
  };

  const setPersonDates = (name: string, dates: string[]) => {
    setAvailabilityMap((prev) => {
      const next = { ...prev };
      if (dates.length === allDates.length) {
        delete next[name];
      } else {
        next[name] = dates;
      }
      return next;
    });
  };

  const togglePersonDate = (name: string, dateIso: string) => {
    const current = getPersonDates(name);
    const exists = current.includes(dateIso);
    const nextDates = exists
      ? current.filter((d) => d !== dateIso)
      : allDates.filter((d) => d === dateIso || current.includes(d));
    setPersonDates(name, nextDates);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedAvail: Record<string, string[]> = {};
    selectedNames.forEach((name) => {
      if (availabilityMap[name] && availabilityMap[name].length < allDates.length) {
        cleanedAvail[name] = availabilityMap[name];
      }
    });
    updateMonthParticipants(
      sheet.id,
      selectedNames,
      Object.keys(cleanedAvail).length > 0 ? cleanedAvail : undefined
    );
  };

  return (
    <BottomSheet
      open={activeModal === 'monthParticipants'}
      onClose={closeModal}
      title={`Quân số & Ngày trực ${sheet.name}`}
      subtitle="Chọn người tham gia & số ngày có mặt (chỉ Admin 0)"
    >
      <form onSubmit={handleSave} className="p-4 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-extrabold text-slate-800">
            Đã chọn: {selectedNames.length}/{activePersonnel.length} người
          </span>
          <div className="flex gap-1">
            {guardedInMonth.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  const activeSet = new Set(activePersonnel.map((p) => p.name));
                  setSelectedNames(guardedInMonth.filter((n) => activeSet.has(n)));
                }}
                className="px-2 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-[10px] font-bold"
              >
                Đang trực
              </button>
            )}
            <button
              type="button"
              onClick={() => setSelectedNames(activePersonnel.map((p) => p.name))}
              className="px-2 py-1 rounded-lg bg-slate-200 text-slate-700 text-[10px] font-bold"
            >
              Tất cả
            </button>
            <button
              type="button"
              onClick={() => setSelectedNames([])}
              className="px-2 py-1 rounded-lg bg-slate-100 text-slate-500 text-[10px] font-bold"
            >
              Bỏ
            </button>
          </div>
        </div>

        <div className="max-h-[48vh] overflow-y-auto space-y-1.5 pr-0.5">
          {activePersonnel.map((p) => {
            const checked = selectedNames.includes(p.name);
            const hasFull = p.fullName && p.fullName !== p.name;
            const personDates = getPersonDates(p.name);
            const isPartial = checked && personDates.length < allDates.length;
            const isExpanded = expandedPerson === p.name;
            const estShifts = checked ? expectedMap[p.name] : undefined;

            return (
              <div
                key={p.name}
                className={`rounded-xl border transition-colors ${
                  checked
                    ? isPartial
                      ? 'bg-amber-50/70 border-amber-300'
                      : 'bg-emerald-50/70 border-emerald-200'
                    : 'bg-white border-slate-200'
                }`}
              >
                <div className="flex items-center justify-between gap-2 px-2.5 py-2">
                  <label className="flex items-center gap-2 min-w-0 flex-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleName(p.name)}
                      className="w-3.5 h-3.5 accent-[#10B981] shrink-0"
                    />
                    <div className="min-w-0">
                      <div
                        className={`text-xs truncate ${
                          checked ? 'font-bold text-[#111318]' : 'text-slate-500'
                        }`}
                      >
                        {p.name}
                      </div>
                      {hasFull && (
                        <div className="text-[10px] text-slate-400 truncate">
                          {p.fullName}
                        </div>
                      )}
                    </div>
                  </label>

                  {checked && allDates.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedPerson(isExpanded ? null : p.name)
                      }
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold border shrink-0 transition-colors ${
                        isPartial
                          ? 'bg-amber-100 text-amber-900 border-amber-300'
                          : 'bg-white text-emerald-800 border-emerald-200'
                      }`}
                    >
                      <CalendarDays className="w-3 h-3" />
                      <span>
                        {personDates.length}/{allDates.length}đ
                        {estShifts !== undefined
                          ? ` • ~${Math.round(estShifts * 10) / 10} ca`
                          : ''}
                      </span>
                      {isExpanded ? (
                        <ChevronUp className="w-3 h-3" />
                      ) : (
                        <ChevronDown className="w-3 h-3" />
                      )}
                    </button>
                  )}
                </div>

                {checked && isExpanded && allDates.length > 0 && (
                  <div className="px-2.5 pb-2.5 pt-1 border-t border-black/5 space-y-2">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[10px] font-semibold text-slate-600">
                        Chạm ngày có mặt gác:
                      </span>
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() => setPersonDates(p.name, allDates)}
                          className="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-bold text-slate-700"
                        >
                          Đủ
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setPersonDates(
                              p.name,
                              allDates.slice(0, Math.ceil(allDates.length / 2))
                            )
                          }
                          className="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-bold text-slate-700"
                        >
                          Nửa đầu
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setPersonDates(
                              p.name,
                              allDates.slice(Math.floor(allDates.length / 2))
                            )
                          }
                          className="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-bold text-slate-700"
                        >
                          Nửa cuối
                        </button>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {allDates.map((iso) => {
                        const active = personDates.includes(iso);
                        const dInfo = getDayInfo(iso);
                        return (
                          <button
                            key={iso}
                            type="button"
                            onClick={() => togglePersonDate(p.name, iso)}
                            className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition-colors ${
                              active
                                ? 'bg-[#10B981] text-white border-[#10B981]'
                                : 'bg-white text-slate-400 border-slate-200 line-through'
                            }`}
                          >
                            {dInfo.short} {formatShortVNDate(iso)}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <p className="text-[11px] text-slate-500">
          * Lưu xong bấm <strong>Tự cắt đều</strong> hoặc <strong>Xoay vòng</strong> để hệ thống tự chia ca tỷ lệ theo số ngày có mặt của từng người.
        </p>

        <div className="flex gap-2">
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
            Lưu quân số
          </button>
        </div>
      </form>
    </BottomSheet>
  );
};
