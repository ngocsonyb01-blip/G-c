import React, { useState } from 'react';
import { Building2, KeyRound, Link2, LogOut, PlusCircle, Users } from 'lucide-react';
import { Toast } from '../components/layout/Toast';
import { useDutyStore } from '../store/useDutyStore';

export const UnitSetupScreen: React.FC = () => {
  const authUser = useDutyStore((s) => s.authUser);
  const createUnit = useDutyStore((s) => s.createUnit);
  const joinUnit = useDutyStore((s) => s.joinUnit);
  const signOutAccount = useDutyStore((s) => s.signOutAccount);
  const openModal = useDutyStore((s) => s.openModal);

  const [unitName, setUnitName] = useState('');
  const [useSampleData, setUseSampleData] = useState(true);
  const [inviteCode, setInviteCode] = useState('');
  const [busy, setBusy] = useState(false);

  if (!authUser) return null;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!unitName.trim()) return;
    setBusy(true);
    try {
      await createUnit(unitName, useSampleData);
    } finally {
      setBusy(false);
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteCode.trim()) return;
    setBusy(true);
    try {
      await joinUnit(inviteCode);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-[#E9EBEF] flex justify-center">
      <div className="w-full max-w-[540px] min-h-[100dvh] bg-[#F6F6F8] shadow-xl relative flex flex-col safe-top safe-bottom">
        <Toast />

        <div className="bg-[#FF1744] text-white px-5 py-6 rounded-b-[28px] shadow-md flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-bold text-white/80 uppercase tracking-wider">
              Thiết lập đơn vị
            </div>
            <h1 className="text-lg font-black truncate mt-0.5">
              Xin chào {authUser.fullName}
            </h1>
            <p className="text-[11px] text-white/85 truncate">{authUser.email}</p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => openModal('accountUnits')}
              className="px-2.5 py-2 rounded-xl bg-white text-[#FF1744] text-xs font-extrabold flex items-center gap-1 shadow-xs"
            >
              <Link2 className="w-3.5 h-3.5" />
              <span>Liên kết TK</span>
            </button>
            <button
              type="button"
              onClick={() => void signOutAccount()}
              className="px-2.5 py-2 rounded-xl bg-white/20 hover:bg-white/30 text-white text-xs font-bold flex items-center gap-1"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Thoát</span>
            </button>
          </div>
        </div>

        <div className="p-4 space-y-4 flex-1">
          {/* Card 1: Create new unit */}
          <form
            onSubmit={handleCreate}
            className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-3"
          >
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#FF1744]/10 text-[#FF1744] flex items-center justify-center shrink-0">
                <Building2 className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-extrabold text-slate-900">
                  Tạo đơn vị mới (làm Admin)
                </h2>
                <p className="text-[11px] text-slate-500">
                  Tạo không gian lịch gác riêng và nhận mã mời cho đồng đội
                </p>
              </div>
            </div>

            <input
              type="text"
              required
              placeholder="Tên đơn vị (vd: Trạm K5, Đại đội 1...)"
              value={unitName}
              onChange={(e) => setUnitName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-semibold outline-none focus:ring-2 focus:ring-[#FF1744]"
            />

            <label className="flex items-center gap-2 text-xs font-semibold text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={useSampleData}
                onChange={(e) => setUseSampleData(e.target.checked)}
                className="w-4 h-4 accent-[#FF1744]"
              />
              <span>Nạp sẵn dữ liệu mẫu 2026 để dùng thử / kế thừa</span>
            </label>

            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 rounded-xl bg-[#FF1744] hover:bg-[#D5002F] disabled:opacity-60 text-white text-xs font-extrabold flex items-center justify-center gap-1.5"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Tạo đơn vị mới</span>
            </button>
          </form>

          {/* Card 2: Join unit */}
          <form
            onSubmit={handleJoin}
            className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-3"
          >
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 text-[#10B981] flex items-center justify-center shrink-0">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-extrabold text-slate-900">
                  Tham gia đơn vị có sẵn
                </h2>
                <p className="text-[11px] text-slate-500">
                  Nhập mã mời do Admin đơn vị gửi cho bạn (vd: GAC-8392)
                </p>
              </div>
            </div>

            <input
              type="text"
              required
              placeholder="Nhập mã mời (vd: GAC-XXXX)"
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-extrabold tracking-widest uppercase outline-none focus:ring-2 focus:ring-[#10B981]"
            />

            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 rounded-xl bg-[#10B981] hover:bg-[#059669] disabled:opacity-60 text-white text-xs font-extrabold flex items-center justify-center gap-1.5"
            >
              <KeyRound className="w-4 h-4" />
              <span>Tham gia ngay</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
