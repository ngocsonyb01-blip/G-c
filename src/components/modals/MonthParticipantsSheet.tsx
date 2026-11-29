import React, { useEffect, useMemo, useState } from 'react';
import { getPersonName } from '../../domain/shift.utils';
import { useDutyStore } from '../../store/useDutyStore';
import { BottomSheet } from '../common/BottomSheet';

export const MonthParticipantsSheet: React.FC = () => {
  const activeModal = useDutyStore((s) => s.activeModal);
  const closeModal = useDutyStore((s) => s.closeModal);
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
  }, [activeModal, sheet, guardedInMonth, activePersonnel]);

  if (!sheet) return null;

  const toggleName = (name: string) => {
    setSelectedNames((prev) =>
      prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name]
    );
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateMonthParticipants(sheet.id, selectedNames);
  };

  return (
    <BottomSheet
      open={activeModal === 'monthParticipants'}
      onClose={closeModal}
      title={`Quân số ${sheet.name}`}
      subtitle="Cơ sở cắt ca theo ngày & tính tháng công tác"
    >
      <form onSubmit={handleSave} className="p-4 space-y-3.5">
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

        <div className="max-h-[45vh] overflow-y-auto grid grid-cols-2 gap-1.5">
          {activePersonnel.map((p) => {
            const checked = selectedNames.includes(p.name);
            const hasFull = p.fullName && p.fullName !== p.name;
            return (
              <label
                key={p.name}
                className={`flex items-center gap-2 px-2.5 py-2 rounded-xl border text-xs cursor-pointer transition-colors ${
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
            Lưu quân số tháng
          </button>
        </div>
      </form>
    </BottomSheet>
  );
};
