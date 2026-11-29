import React, { useMemo, useState } from 'react';
import { Pencil, Plus } from 'lucide-react';
import { BottomSheet } from '../components/common/BottomSheet';
import { SHIFTS } from '../data/constants';
import {
  formatShortNameFromFull,
  getPersonnelLoginCodeMap,
} from '../domain/personnel.utils';
import { getPersonLookupData } from '../domain/stats.engine';
import { useDutyStore } from '../store/useDutyStore';

export const LookupScreen: React.FC = () => {
  const sheets = useDutyStore((s) => s.sheets);
  const personnel = useDutyStore((s) => s.personnel);
  const isAdmin = useDutyStore((s) => s.isAdmin);
  const lookupPerson = useDutyStore((s) => s.lookupPerson);
  const setLookupPerson = useDutyStore((s) => s.setLookupPerson);
  const addNewPerson = useDutyStore((s) => s.addNewPerson);
  const updatePersonInfo = useDutyStore((s) => s.updatePersonInfo);
  const togglePersonActive = useDutyStore((s) => s.togglePersonActive);

  const codeMap = useMemo(() => getPersonnelLoginCodeMap(personnel), [personnel]);

  const [newFullName, setNewFullName] = useState('');
  const [newShortName, setNewShortName] = useState('');
  const [newShortManual, setNewShortManual] = useState(false);

  // BottomSheet xem chi tiết thống kê cá nhân khi bấm vào dòng
  const [showStatsSheet, setShowStatsSheet] = useState(false);
  const [isEditingInSheet, setIsEditingInSheet] = useState(false);
  const [editFullVal, setEditFullVal] = useState('');
  const [editShortVal, setEditShortVal] = useState('');
  const [editShortManual, setEditShortManual] = useState(false);

  const result = useMemo(
    () => getPersonLookupData(sheets, lookupPerson, personnel),
    [sheets, lookupPerson, personnel]
  );

  const selectedPerson = useMemo(
    () => personnel.find((p) => p.name === lookupPerson),
    [personnel, lookupPerson]
  );
  const selectedDisplayName = selectedPerson?.fullName || result.name;

  const handleAddPerson = (e: React.FormEvent) => {
    e.preventDefault();
    const shortToSave =
      newShortName.trim() || formatShortNameFromFull(newFullName);
    if (!shortToSave) return;
    if (addNewPerson(shortToSave, newFullName)) {
      setLookupPerson(shortToSave);
      setNewFullName('');
      setNewShortName('');
      setNewShortManual(false);
    }
  };

  const startEditInSheet = () => {
    setEditFullVal(selectedDisplayName);
    setEditShortVal(result.name);
    setEditShortManual(false);
    setIsEditingInSheet(true);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (updatePersonInfo(result.name, editFullVal, editShortVal)) {
      setIsEditingInSheet(false);
    }
  };

  return (
    <div className="p-4 space-y-4 screen-enter">
      {/* 2-Column Roster Table: Cột 1 = Tên, Cột 2 = Tên rút gọn */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-4 py-3 bg-[#10B981] text-white flex items-center justify-between">
          <h3 className="text-xs font-extrabold uppercase tracking-wider">
            Danh sách quân số ({personnel.length})
          </h3>
        </div>

        {isAdmin && (
          <form
            onSubmit={handleAddPerson}
            className="p-2.5 bg-emerald-50/50 border-b border-slate-200 flex items-center gap-1.5"
          >
            <input
              type="text"
              value={newFullName}
              onChange={(e) => {
                const val = e.target.value;
                setNewFullName(val);
                if (!newShortManual) {
                  setNewShortName(formatShortNameFromFull(val));
                }
              }}
              placeholder="Tên đầy đủ..."
              className="flex-1 min-w-0 rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs outline-none focus:ring-2 focus:ring-[#10B981]"
            />
            <input
              type="text"
              value={newShortName}
              onChange={(e) => {
                setNewShortName(e.target.value);
                setNewShortManual(Boolean(e.target.value.trim()));
              }}
              placeholder="N.V.Tên"
              className="w-28 rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold outline-none focus:ring-2 focus:ring-[#10B981]"
            />
            <button
              type="submit"
              className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#FF1744] text-white text-xs font-bold"
            >
              <Plus className="w-3.5 h-3.5" />
              Thêm
            </button>
          </form>
        )}

        <div
          className={`overflow-y-auto ${
            isAdmin
              ? 'max-h-[calc(100dvh-250px)]'
              : 'max-h-[calc(100dvh-200px)]'
          }`}
        >
          <table className="w-full text-xs border-collapse">
            <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-500 z-10">
              <tr>
                <th className="pl-3 pr-1 py-2.5 text-center font-extrabold w-[44px]">
                  Mã
                </th>
                <th className="px-2.5 py-2.5 text-left font-extrabold">Tên</th>
                <th className="px-3 py-2.5 text-left font-extrabold w-[138px]">
                  Tên rút gọn
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {personnel.map((p) => {
                const isSelected = lookupPerson === p.name && showStatsSheet;
                const displayFull = p.fullName || p.name;
                const loginCode = codeMap.get(p.name);

                return (
                  <tr
                    key={p.name}
                    onClick={() => {
                      setLookupPerson(p.name);
                      setIsEditingInSheet(false);
                      setShowStatsSheet(true);
                    }}
                    className={`cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-rose-50/80'
                        : p.active
                        ? 'hover:bg-slate-50'
                        : 'bg-slate-50/70 opacity-60'
                    }`}
                  >
                    <td className="pl-3 pr-1 py-2.5 text-center">
                      <span
                        className={`inline-flex items-center justify-center min-w-[24px] h-6 px-1.5 rounded-lg text-[11px] font-black tabular-nums ${
                          loginCode === 0
                            ? 'bg-[#FF1744] text-white'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {loginCode}
                      </span>
                    </td>
                    <td className="px-2.5 py-2.5 font-semibold text-slate-800">
                      <span
                        className={`${
                          isSelected ? 'font-extrabold text-[#FF1744]' : ''
                        } ${!p.active ? 'line-through text-slate-400' : ''}`}
                      >
                        {displayFull}
                      </span>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center justify-between gap-1.5">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-lg text-[11px] font-bold ${
                            isSelected
                              ? 'bg-[#FF1744] text-white'
                              : p.active
                              ? 'bg-emerald-50 text-emerald-800'
                              : 'bg-slate-200 text-slate-500'
                          }`}
                        >
                          {p.name}
                        </span>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              togglePersonActive(p.name);
                            }}
                            title={
                              p.active
                                ? 'Đang tham gia gác (Bấm để tắt)'
                                : 'Đã nghỉ gác (Bấm để bật lại)'
                            }
                            className={`w-8 h-5 rounded-full transition-colors relative shrink-0 ${
                              p.active ? 'bg-[#10B981]' : 'bg-slate-300'
                            }`}
                          >
                            <span
                              className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow-xs transition-transform ${
                                p.active ? 'left-3.5' : 'left-0.5'
                              }`}
                            />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* BottomSheet: Thống kê cá nhân + nút Sửa ngay bên trong */}
      <BottomSheet
        open={showStatsSheet && Boolean(result.stat)}
        onClose={() => {
          setShowStatsSheet(false);
          setIsEditingInSheet(false);
        }}
        title="Chi tiết quân số"
      >
        {result.stat && (
          <div className="p-4 space-y-3">
            <div className="bg-[#10B981] text-white rounded-2xl p-4 shadow-sm space-y-3">
              {/* 1 dòng tên duy nhất: Tên thật + Biệt danh + nút Sửa */}
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-lg font-black leading-tight">
                      {selectedDisplayName}
                    </span>
                    <span className="text-xs font-bold bg-white/20 px-2 py-0.5 rounded-lg">
                      {result.name}
                    </span>
                    {isAdmin && !isEditingInSheet && (
                      <button
                        type="button"
                        onClick={startEditInSheet}
                        title="Sửa tên & biệt danh"
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white text-[#10B981] text-[11px] font-bold hover:bg-emerald-50 transition-colors"
                      >
                        <Pencil className="w-3 h-3" />
                        Sửa
                      </button>
                    )}
                  </div>
                  <div className="text-xs text-emerald-50 mt-1">
                    {result.stat.monthsActive} tháng công tác • TB{' '}
                    {result.stat.avgPerMonth} ca/tháng
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div className="text-[10px] font-bold uppercase text-emerald-50">
                    Hệ số
                  </div>
                  <div className="text-2xl font-black text-white tabular-nums">
                    {result.stat.heSo.toFixed(2)}
                  </div>
                </div>
              </div>

              {/* Form sửa inline ngay trong bảng thống kê */}
              {isEditingInSheet && (
                <form
                  onSubmit={handleSaveEdit}
                  className="bg-white text-slate-800 rounded-xl p-3 space-y-2.5"
                >
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 mb-1">
                        Tên thật
                      </label>
                      <input
                        type="text"
                        autoFocus
                        value={editFullVal}
                        onChange={(e) => {
                          const val = e.target.value;
                          setEditFullVal(val);
                          if (!editShortManual) {
                            setEditShortVal(formatShortNameFromFull(val));
                          }
                        }}
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold outline-none focus:ring-2 focus:ring-[#10B981]"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 mb-1">
                        Tên rút gọn
                      </label>
                      <input
                        type="text"
                        value={editShortVal}
                        onChange={(e) => {
                          setEditShortVal(e.target.value);
                          setEditShortManual(true);
                        }}
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-bold outline-none focus:ring-2 focus:ring-[#FF1744]"
                      />
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setIsEditingInSheet(false)}
                      className="flex-1 py-1.5 rounded-lg border border-slate-300 text-xs font-bold text-slate-600"
                    >
                      Hủy
                    </button>
                    <button
                      type="submit"
                      className="flex-1 py-1.5 rounded-lg bg-[#FF1744] text-white text-xs font-bold"
                    >
                      Lưu tất cả tháng
                    </button>
                  </div>
                </form>
              )}

              <div className="grid grid-cols-3 gap-2 text-center pt-1">
                <div className="bg-white/15 rounded-xl py-2 px-1">
                  <div className="text-base font-black tabular-nums">
                    {result.directCount}
                  </div>
                  <div className="text-[10px] text-emerald-50">Trực chính</div>
                </div>
                <div className="bg-white/20 rounded-xl py-2 px-1">
                  <div className="text-base font-black tabular-nums">
                    {result.coverCount}
                  </div>
                  <div className="text-[10px] text-emerald-50">Gác thay</div>
                </div>
                <div className="bg-rose-500/30 rounded-xl py-2 px-1">
                  <div className="text-base font-black tabular-nums">
                    {result.delegatedCount}
                  </div>
                  <div className="text-[10px] text-rose-50">Nhờ gác</div>
                </div>
              </div>

              {/* 6-shift breakdown */}
              <div className="grid grid-cols-6 gap-1 pt-1">
                {SHIFTS.map((sh) => (
                  <div
                    key={sh.id}
                    className="bg-white/15 rounded-lg py-1.5 text-center"
                  >
                    <div className="text-[9px] text-emerald-50">{sh.label}</div>
                    <div className="text-xs font-black tabular-nums">
                      {result.stat!.shifts[sh.id]}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setShowStatsSheet(false);
                setIsEditingInSheet(false);
              }}
              className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors"
            >
              Đóng
            </button>
          </div>
        )}
      </BottomSheet>
    </div>
  );
};
