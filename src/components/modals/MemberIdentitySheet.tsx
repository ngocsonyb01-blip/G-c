import React from 'react';
import { Check, UserCheck, UserX } from 'lucide-react';
import { useDutyStore } from '../../store/useDutyStore';
import { BottomSheet } from '../common/BottomSheet';

export const MemberIdentitySheet: React.FC = () => {
  const activeModal = useDutyStore((s) => s.activeModal);
  const closeModal = useDutyStore((s) => s.closeModal);
  const authUser = useDutyStore((s) => s.authUser);
  const units = useDutyStore((s) => s.units);
  const unitMembers = useDutyStore((s) => s.unitMembers);
  const activeUnitId = useDutyStore((s) => s.activeUnitId);
  const personnel = useDutyStore((s) => s.personnel);
  const linkPersonInActiveUnit = useDutyStore((s) => s.linkPersonInActiveUnit);
  const selectGuestModeInActiveUnit = useDutyStore(
    (s) => s.selectGuestModeInActiveUnit
  );

  if (!authUser || !activeUnitId) return null;

  const activeUnit = units.find((u) => u.unitId === activeUnitId) || null;
  if (!activeUnit) return null;

  const takenByOther = new Map<string, string>();
  unitMembers.forEach((m) => {
    if (m.userId !== authUser.id && m.linkedPersonName) {
      takenByOther.set(m.linkedPersonName, m.displayName);
    }
  });

  return (
    <BottomSheet
      open={activeModal === 'memberIdentity'}
      onClose={closeModal}
      title="Bạn là ai trong nhóm gác?"
      subtitle={activeUnit.unitName}
    >
      <div className="p-4 space-y-3.5">
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2.5 text-xs text-emerald-900">
          Hãy chọn tên của bạn trong <strong>danh sách quân số</strong> của nhóm để
          hệ thống đánh dấu lịch trực và thống kê ca. Nếu bạn chưa có tên trong danh
          sách, hãy chọn <strong>Chế độ Khách</strong> để Quản trị viên thêm bạn sau.
        </div>

        <div className="space-y-1.5 max-h-64 overflow-y-auto pr-0.5">
          {personnel.length === 0 ? (
            <div className="text-center py-4 text-xs text-slate-500">
              Nhóm chưa có danh sách quân số.
            </div>
          ) : (
            personnel.map((p) => {
              const isMine = activeUnit.linkedPersonName === p.name && !activeUnit.isGuest;
              const claimedBy = takenByOther.get(p.name);
              return (
                <button
                  key={p.name}
                  type="button"
                  disabled={Boolean(claimedBy)}
                  onClick={() => void linkPersonInActiveUnit(p.name)}
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-left flex items-center justify-between gap-2 transition-colors ${
                    isMine
                      ? 'bg-emerald-50 border-emerald-400 text-emerald-950 font-bold'
                      : claimedBy
                      ? 'bg-slate-50 border-slate-200 text-slate-400 cursor-not-allowed'
                      : 'bg-white border-slate-200 hover:border-[#10B981] text-slate-800'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold truncate">{p.name}</div>
                    {p.fullName && p.fullName !== p.name && (
                      <div className="text-[11px] opacity-75 truncate">
                        {p.fullName}
                      </div>
                    )}
                  </div>
                  {isMine ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-100 text-emerald-800 text-[10px] font-extrabold shrink-0">
                      <Check className="w-3 h-3" />
                      Đã chọn
                    </span>
                  ) : claimedBy ? (
                    <span className="text-[10px] font-bold text-slate-400 shrink-0">
                      Đã gắn ({claimedBy})
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#10B981] shrink-0">
                      <UserCheck className="w-3.5 h-3.5" />
                      Chọn
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>

        <div className="pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={() => void selectGuestModeInActiveUnit()}
            className="w-full py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-950 text-xs font-extrabold flex items-center justify-center gap-1.5"
          >
            <UserX className="w-4 h-4" />
            <span>Tôi chưa có tên trong danh sách — Vào chế độ Khách</span>
          </button>
        </div>
      </div>
    </BottomSheet>
  );
};
