import React, { useEffect, useState } from 'react';
import { Lock, Unlock } from 'lucide-react';
import { SHIFTS } from '../../data/constants';
import { formatShortVNDate, getDayInfo } from '../../domain/date.utils';
import { getMonthSelectableNames } from '../../domain/shift.utils';
import { useDutyStore } from '../../store/useDutyStore';
import { BottomSheet } from '../common/BottomSheet';

export const EditCellSheet: React.FC = () => {
  const activeModal = useDutyStore((s) => s.activeModal);
  const editCellTarget = useDutyStore((s) => s.editCellTarget);
  const closeModal = useDutyStore((s) => s.closeModal);
  const sheets = useDutyStore((s) => s.sheets);
  const personnel = useDutyStore((s) => s.personnel);
  const saveCellEdit = useDutyStore((s) => s.saveCellEdit);

  const sheet = editCellTarget
    ? sheets.find((m) => m.id === editCellTarget.monthId)
    : undefined;
  const day = sheet && editCellTarget ? sheet.days[editCellTarget.dayIdx] : undefined;
  const cell = day && editCellTarget ? day.shifts[editCellTarget.shiftIdx] : undefined;
  const shiftMeta = editCellTarget ? SHIFTS[editCellTarget.shiftIdx] : undefined;

  const [selectedName, setSelectedName] = useState('');
  const [locked, setLocked] = useState(false);

  const selectableNames = React.useMemo(() => {
    const set = new Set(getMonthSelectableNames(sheet, personnel));
    if (cell?.actual) set.add(cell.actual);
    if (cell?.assigned) set.add(cell.assigned);
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'vi'));
  }, [sheet, personnel, cell]);

  useEffect(() => {
    if (!cell) return;
    setSelectedName(cell.actual || cell.assigned || '');
    setLocked(Boolean(cell.locked));
  }, [cell, editCellTarget]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editCellTarget) return;
    saveCellEdit(
      editCellTarget.monthId,
      editCellTarget.dayIdx,
      editCellTarget.shiftIdx,
      selectedName,
      selectedName,
      locked
    );
  };

  const subtitle =
    day && sheet
      ? `${getDayInfo(day.date).short} ${formatShortVNDate(day.date)} • ${sheet.name}`
      : '';

  return (
    <BottomSheet
      open={activeModal === 'editCell' && Boolean(editCellTarget)}
      onClose={closeModal}
      title={shiftMeta ? `Sửa ca ${shiftMeta.label}` : 'Sửa ca gác'}
      subtitle={subtitle}
    >
      <form onSubmit={handleSave} className="p-5 space-y-3.5">
        {/* Khóa / mở ca không phải gác (lưu ngay khi bấm) */}
        <button
          type="button"
          onClick={() => {
            const nextLocked = !locked;
            setLocked(nextLocked);
            if (editCellTarget) {
              saveCellEdit(
                editCellTarget.monthId,
                editCellTarget.dayIdx,
                editCellTarget.shiftIdx,
                nextLocked ? '' : selectedName,
                nextLocked ? '' : selectedName,
                nextLocked
              );
            }
          }}
          className={`w-full p-3 rounded-xl border flex items-center justify-between text-xs font-bold transition-colors ${
            locked
              ? 'bg-slate-800 text-white border-slate-800'
              : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
          }`}
        >
          <span className="inline-flex items-center gap-2">
            {locked ? (
              <Lock className="w-4 h-4 text-amber-300" />
            ) : (
              <Unlock className="w-4 h-4 text-slate-400" />
            )}
            {locked
              ? 'Ca này đang KHÓA (Bấm để mở lại)'
              : 'Khóa ca này (Không phải gác)'}
          </span>
          <span className="text-[11px] opacity-80">{locked ? 'Mở khóa' : 'Khóa ngay'}</span>
        </button>

        {!locked && (
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-bold text-slate-600">
                Chọn người gác trong tháng ({selectableNames.length})
              </label>
              <button
                type="button"
                onClick={() => setSelectedName('')}
                className={`px-2 py-0.5 rounded-lg text-[11px] font-bold border transition-colors ${
                  selectedName === ''
                    ? 'bg-slate-800 text-white border-slate-800'
                    : 'bg-slate-50 text-slate-500 border-slate-200 hover:bg-slate-100'
                }`}
              >
                Để trống
              </button>
            </div>
            <div className="grid grid-cols-3 gap-1.5 max-h-56 overflow-y-auto pr-0.5">
              {selectableNames.map((name) => {
                const active = selectedName === name;
                return (
                  <button
                    key={name}
                    type="button"
                    onClick={() => setSelectedName(name)}
                    className={`px-2 py-2 rounded-xl text-xs font-bold border truncate transition-all ${
                      active
                        ? 'bg-[#FF1744] text-white border-[#FF1744] shadow-xs'
                        : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {name}
                  </button>
                );
              })}
            </div>
          </div>
        )}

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
            Lưu ca
          </button>
        </div>
      </form>
    </BottomSheet>
  );
};
