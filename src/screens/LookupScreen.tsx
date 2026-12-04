import React, { useMemo, useState } from 'react';
import { Check, Copy, KeyRound, Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react';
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
  const activeUnitId = useDutyStore((s) => s.activeUnitId);
  const unitMembers = useDutyStore((s) => s.unitMembers);
  const unitAccessCodes = useDutyStore((s) => s.unitAccessCodes);
  const lookupPerson = useDutyStore((s) => s.lookupPerson);
  const setLookupPerson = useDutyStore((s) => s.setLookupPerson);
  const addNewPerson = useDutyStore((s) => s.addNewPerson);
  const updatePersonInfo = useDutyStore((s) => s.updatePersonInfo);
  const togglePersonActive = useDutyStore((s) => s.togglePersonActive);
  const issuePersonAccessCode = useDutyStore((s) => s.issuePersonAccessCode);
  const issueAllPersonnelAccessCodes = useDutyStore(
    (s) => s.issueAllPersonnelAccessCodes
  );
  const revokePersonAccessCode = useDutyStore((s) => s.revokePersonAccessCode);
  const showToast = useDutyStore((s) => s.showToast);

  const codeMap = useMemo(() => getPersonnelLoginCodeMap(personnel), [personnel]);
  const accessCodeMap = useMemo(
    () => new Map(unitAccessCodes.map((c) => [c.personName, c])),
    [unitAccessCodes]
  );
  const verifiedMemberMap = useMemo(() => {
    const map = new Map<string, { displayName: string; email: string }>();
    unitMembers.forEach((m) => {
      if (m.linkedPersonName && m.isVerifiedAccount && !map.has(m.linkedPersonName)) {
        map.set(m.linkedPersonName, {
          displayName: m.displayName,
          email: m.email,
        });
      }
    });
    return map;
  }, [unitMembers]);

  const [newFullName, setNewFullName] = useState('');
  const [newShortName, setNewShortName] = useState('');
  const [newShortManual, setNewShortManual] = useState(false);
  const [copiedPerson, setCopiedPerson] = useState<string | null>(null);
  const [issuingAll, setIssuingAll] = useState(false);

  const handleCopyAccessCode = (personName: string, code: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(code);
    }
    setCopiedPerson(personName);
    showToast(`Đã chép mã của ${personName}: ${code}`, 'success');
    setTimeout(() => {
      setCopiedPerson((cur) => (cur === personName ? null : cur));
    }, 1800);
  };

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
        <div className="px-4 py-3 bg-[#10B981] text-white flex items-center justify-between gap-2">
          <h3 className="text-xs font-extrabold uppercase tracking-wider">
            Danh sách quân số ({personnel.length})
          </h3>
          {isAdmin && activeUnitId && (
            <button
              type="button"
              disabled={issuingAll}
              onClick={() => {
                setIssuingAll(true);
                void issueAllPersonnelAccessCodes().finally(() => {
                  setIssuingAll(false);
                });
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white text-[#059669] hover:bg-emerald-50 text-[11px] font-extrabold shadow-xs transition-colors shrink-0 disabled:opacity-60"
            >
              <KeyRound className="w-3 h-3" />
              <span>{issuingAll ? 'Đang cấp...' : 'Cấp mã tất cả'}</span>
            </button>
          )}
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
                <th
                  className={`pl-3 pr-1 py-2.5 text-center font-extrabold ${
                    isAdmin && activeUnitId ? 'w-[76px]' : 'w-[44px]'
                  }`}
                >
                  Mã
                </th>
                <th className="px-2.5 py-2.5 text-left font-extrabold">Tên</th>
                <th className="px-3 py-2.5 text-left font-extrabold w-[124px]">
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
                      {isAdmin && activeUnitId && accessCodeMap.has(p.name) ? (
                        (() => {
                          const issued = accessCodeMap.get(p.name)!;
                          const isCopied = copiedPerson === p.name;
                          return (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleCopyAccessCode(p.name, issued.code);
                              }}
                              title="Chạm để chép mã đăng nhập"
                              className={`inline-flex items-center justify-center gap-1 h-6 px-1.5 rounded-lg text-[10px] font-mono font-extrabold whitespace-nowrap transition-colors ${
                                isCopied
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                              }`}
                            >
                              <span>{issued.code}</span>
                              {isCopied ? (
                                <Check className="w-2.5 h-2.5 shrink-0" />
                              ) : (
                                <Copy className="w-2.5 h-2.5 shrink-0" />
                              )}
                            </button>
                          );
                        })()
                      ) : (
                        <span
                          className={`inline-flex items-center justify-center min-w-[24px] h-6 px-1.5 rounded-lg text-[11px] font-black tabular-nums ${
                            loginCode === 0
                              ? 'bg-[#FF1744] text-white'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {loginCode}
                        </span>
                      )}
                    </td>
                    <td className="px-2.5 py-2.5 font-semibold text-slate-800">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`${
                            isSelected ? 'font-extrabold text-[#FF1744]' : ''
                          } ${!p.active ? 'line-through text-slate-400' : ''}`}
                        >
                          {displayFull}
                        </span>
                        {isAdmin && activeUnitId && verifiedMemberMap.has(p.name) && (
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200/70 text-[9px] font-extrabold">
                            Đã liên kết
                          </span>
                        )}
                      </div>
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

            {isAdmin && activeUnitId && (
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <KeyRound className="w-4 h-4 text-[#059669]" />
                    <span className="text-xs font-extrabold text-slate-900">
                      Mã 5 số (Đăng nhập nhanh)
                    </span>
                  </div>
                  <span className="text-[10px] font-semibold text-slate-500">
                    Dùng nhiều lần
                  </span>
                </div>

                {verifiedMemberMap.has(result.stat.name) && (
                  <div className="text-[11px] font-semibold text-blue-700 bg-blue-50 border border-blue-200/80 rounded-xl px-2.5 py-1.5">
                    Đã liên kết tài khoản:{' '}
                    <span className="font-extrabold">
                      {verifiedMemberMap.get(result.stat.name)!.email ||
                        verifiedMemberMap.get(result.stat.name)!.displayName}
                    </span>{' '}
                    (giữ quyền vào nhóm kể cả khi thu hồi mã).
                  </div>
                )}

                <p className="text-[10px] text-slate-500 leading-relaxed">
                  Thu hồi mã vẫn giữ nguyên tên trong danh sách; thành viên đã liên kết Google/Email vẫn đăng nhập bình thường.
                </p>

                {accessCodeMap.has(result.stat.name) ? (
                  (() => {
                    const issued = accessCodeMap.get(result.stat!.name)!;
                    const isCopied = copiedPerson === result.stat!.name;
                    return (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2 bg-white border border-emerald-200 rounded-xl px-3 py-2">
                          <span className="text-base font-mono font-black tracking-wider text-emerald-700">
                            {issued.code}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              handleCopyAccessCode(result.stat!.name, issued.code)
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#10B981] hover:bg-[#059669] text-white text-[11px] font-bold transition-colors"
                          >
                            {isCopied ? (
                              <>
                                <Check className="w-3.5 h-3.5" />
                                <span>Đã chép</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                <span>Chép mã</span>
                              </>
                            )}
                          </button>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              void issuePersonAccessCode(result.stat!.name, true)
                            }
                            className="flex-1 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold inline-flex items-center justify-center gap-1 transition-colors"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            <span>Đổi mã</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void revokePersonAccessCode(result.stat!.name)
                            }
                            className="flex-1 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-[#FF1744] text-xs font-bold inline-flex items-center justify-center gap-1 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Thu hồi</span>
                          </button>
                        </div>
                      </div>
                    );
                  })()
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      void issuePersonAccessCode(result.stat!.name, false)
                    }
                    className="w-full py-2.5 rounded-xl bg-[#10B981] hover:bg-[#059669] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>Cấp mã cho {result.stat.name}</span>
                  </button>
                )}
              </div>
            )}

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
