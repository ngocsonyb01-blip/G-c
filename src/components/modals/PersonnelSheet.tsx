import React, { useMemo, useState } from 'react';
import { computeFairnessStats } from '../../domain/fairness.engine';
import { useDutyStore } from '../../store/useDutyStore';
import { BottomSheet } from '../common/BottomSheet';

export const PersonnelSheet: React.FC = () => {
  const activeModal = useDutyStore((s) => s.activeModal);
  const closeModal = useDutyStore((s) => s.closeModal);
  const personnel = useDutyStore((s) => s.personnel);
  const sheets = useDutyStore((s) => s.sheets);
  const addNewPerson = useDutyStore((s) => s.addNewPerson);
  const togglePersonActive = useDutyStore((s) => s.togglePersonActive);
  const togglePersonExemptFriSat = useDutyStore((s) => s.togglePersonExemptFriSat);
  const deletePerson = useDutyStore((s) => s.deletePerson);
  const mergePersonnel = useDutyStore((s) => s.mergePersonnel);
  const openConfirm = useDutyStore((s) => s.openConfirm);

  const [newName, setNewName] = useState('');
  const [mergeFrom, setMergeFrom] = useState(() =>
    personnel.some((p) => p.name === 'P. Thắng') ? 'P. Thắng' : personnel[0]?.name || ''
  );
  const [mergeTo, setMergeTo] = useState(() =>
    personnel.some((p) => p.name === 'Thắng') ? 'Thắng' : personnel[1]?.name || ''
  );

  const countMap = useMemo(() => {
    const stats = computeFairnessStats(sheets, personnel);
    const map: Record<string, number> = {};
    stats.rows.forEach((r) => {
      map[r.name] = r.total;
    });
    return map;
  }, [sheets, personnel]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (addNewPerson(newName)) setNewName('');
  };

  return (
    <BottomSheet
      open={activeModal === 'personnel'}
      onClose={closeModal}
      title={`Quản lý nhân sự (${personnel.length})`}
      subtitle="Bật/tắt trực, miễn T6/T7 hoặc gộp tên trùng"
    >
      <div className="p-4 space-y-3.5">
        {/* Add person */}
        <form onSubmit={handleAdd} className="flex gap-2">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Tên nhân sự mới..."
            className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#FF1744]"
          />
          <button
            type="submit"
            className="px-3.5 py-2 rounded-xl bg-[#FF1744] text-white text-xs font-bold"
          >
            + Thêm
          </button>
        </form>

        {/* Merge duplicate names */}
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-2.5 flex items-center gap-1.5">
          <select
            value={mergeFrom}
            onChange={(e) => setMergeFrom(e.target.value)}
            className="flex-1 rounded-lg border border-amber-300 bg-white px-2 py-1.5 text-xs font-semibold"
          >
            {personnel.map((p) => (
              <option key={p.name} value={p.name}>
                {p.name}
              </option>
            ))}
          </select>
          <span className="text-xs font-bold text-amber-800">→</span>
          <select
            value={mergeTo}
            onChange={(e) => setMergeTo(e.target.value)}
            className="flex-1 rounded-lg border border-amber-300 bg-white px-2 py-1.5 text-xs font-semibold"
          >
            {personnel.map((p) => (
              <option key={p.name} value={p.name}>
                {p.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => {
              if (mergeFrom && mergeTo && mergeFrom !== mergeTo) {
                openConfirm({
                  title: 'Gộp tên quân số',
                  message: `Gộp toàn bộ ca của "${mergeFrom}" sang "${mergeTo}"?`,
                  confirmLabel: 'Gộp ngay',
                  tone: 'warning',
                  onConfirm: () => mergePersonnel(mergeFrom, mergeTo),
                });
              }
            }}
            className="px-2.5 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-bold shrink-0"
          >
            Gộp
          </button>
        </div>

        {/* Personnel list */}
        <div className="space-y-1.5">
          {personnel.map((p) => {
            const cnt = countMap[p.name] || 0;
            return (
              <div
                key={p.name}
                className="flex items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <button
                    type="button"
                    onClick={() => togglePersonActive(p.name)}
                    className={`w-8 h-5 rounded-full transition-colors relative shrink-0 ${
                      p.active ? 'bg-emerald-500' : 'bg-slate-300'
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-transform ${
                        p.active ? 'left-3.5' : 'left-0.5'
                      }`}
                    />
                  </button>
                  <span
                    className={`font-bold truncate ${
                      p.active ? 'text-[#111318]' : 'text-slate-400 line-through'
                    }`}
                  >
                    {p.name}
                  </span>
                  <span className="text-[11px] text-slate-400 tabular-nums">({cnt})</span>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => togglePersonExemptFriSat(p.name)}
                    className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border ${
                      p.exemptFriSat
                        ? 'bg-amber-100 text-amber-900 border-amber-300'
                        : 'bg-white text-slate-400 border-slate-200'
                    }`}
                  >
                    Miễn T6/T7
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (cnt === 0) {
                        deletePerson(p.name);
                        return;
                      }
                      openConfirm({
                        title: `Xóa "${p.name}"`,
                        message: `Xóa "${p.name}" khỏi danh sách? Dữ liệu đã gác từ trước (${cnt} ca) vẫn được giữ nguyên.`,
                        confirmLabel: 'Xóa',
                        tone: 'danger',
                        onConfirm: () => deletePerson(p.name),
                      });
                    }}
                    className="px-2 py-0.5 rounded-lg bg-rose-100 text-[#FF1744] font-bold"
                  >
                    ✕
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="pt-2 border-t border-slate-200 flex justify-end">
          <button
            type="button"
            onClick={closeModal}
            className="w-full py-2.5 rounded-xl bg-[#10B981] hover:bg-[#059669] text-white text-xs font-bold transition-colors"
          >
            Đóng
          </button>
        </div>
      </div>
    </BottomSheet>
  );
};
