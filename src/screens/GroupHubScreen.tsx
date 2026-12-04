import React, { useState } from 'react';
import {
  ArrowRight,
  Building2,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Crown,
  Eye,
  EyeOff,
  KeyRound,
  Link2,
  LogOut,
  Mail,
  PlusCircle,
  RefreshCw,
  Shield,
  Trash2,
  UserCheck,
  UserX,
} from 'lucide-react';
import { Toast } from '../components/layout/Toast';
import { authService } from '../services/auth.service';
import { useDutyStore } from '../store/useDutyStore';

export const GroupHubScreen: React.FC = () => {
  const authUser = useDutyStore((s) => s.authUser);
  const units = useDutyStore((s) => s.units);
  const pendingInvitations = useDutyStore((s) => s.pendingInvitations);
  const enterUnit = useDutyStore((s) => s.enterUnit);
  const createUnit = useDutyStore((s) => s.createUnit);
  const joinUnit = useDutyStore((s) => s.joinUnit);
  const acceptInvitation = useDutyStore((s) => s.acceptInvitation);
  const declineInvitation = useDutyStore((s) => s.declineInvitation);
  const toggleHideUnit = useDutyStore((s) => s.toggleHideUnit);
  const deleteUnitById = useDutyStore((s) => s.deleteUnitById);
  const refreshGroupHub = useDutyStore((s) => s.refreshGroupHub);
  const signOutAccount = useDutyStore((s) => s.signOutAccount);
  const openModal = useDutyStore((s) => s.openModal);
  const openConfirm = useDutyStore((s) => s.openConfirm);
  const showToast = useDutyStore((s) => s.showToast);

  const [actionTab, setActionTab] = useState<'create' | 'join'>('create');
  const [unitName, setUnitName] = useState('');
  const [useSampleData, setUseSampleData] = useState(true);
  const [joinCode, setJoinCode] = useState('');
  const [showHidden, setShowHidden] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!authUser) return null;

  const visibleUnits = units.filter((u) => !u.isHidden);
  const hiddenUnits = units.filter((u) => u.isHidden);
  const isTestSandbox = authService.isTestSandbox();

  const handleCopyAccountCode = async () => {
    try {
      await navigator.clipboard.writeText(authUser.accountCode);
      showToast(`Đã chép ${authUser.accountCode}`, 'success');
    } catch {
      showToast(`Mã: ${authUser.accountCode}`, 'info');
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!unitName.trim()) return;
    setBusy(true);
    try {
      const ok = await createUnit(unitName, useSampleData);
      if (ok) setUnitName('');
    } finally {
      setBusy(false);
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    setBusy(true);
    try {
      const ok = await joinUnit(joinCode);
      if (ok) setJoinCode('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-[#E9EBEF] flex justify-center">
      <div className="w-full max-w-[540px] min-h-[100dvh] bg-[#F6F6F8] shadow-xl relative flex flex-col safe-top safe-bottom">
        <Toast />

        {/* Red Hero Header */}
        <div className="bg-[#FF1744] text-white px-4 pt-4 pb-5 rounded-b-[28px] shadow-md space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-2xl overflow-hidden border-2 border-white/60 bg-black shrink-0">
                <img
                  src="./app-icon.jpg"
                  alt="Gác"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h1 className="text-base font-black truncate">{authUser.fullName}</h1>
                  {isTestSandbox && (
                    <span className="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[9px] font-black uppercase">
                      TEST
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-white/85 truncate">{authUser.email}</p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => openModal('accountUnits')}
                className="px-2.5 py-2 rounded-xl bg-white text-[#FF1744] text-[11px] font-extrabold flex items-center gap-1 shadow-xs"
              >
                <Link2 className="w-3.5 h-3.5" />
                <span>Tài khoản</span>
              </button>
              <button
                type="button"
                onClick={() => void signOutAccount()}
                title="Đăng xuất"
                className="p-2 rounded-xl bg-white/20 hover:bg-white/30 text-white"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Personal Account Code Pill */}
          <div className="bg-black/15 border border-white/20 rounded-xl px-3 py-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[11px] font-semibold text-white/80 shrink-0">
                Mã cá nhân:
              </span>
              <span className="text-xs font-black tracking-widest truncate">
                {authUser.accountCode}
              </span>
            </div>
            <button
              type="button"
              onClick={() => void handleCopyAccountCode()}
              className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white text-slate-900 text-[11px] font-extrabold hover:bg-slate-100"
            >
              <Copy className="w-3 h-3 text-[#10B981]" />
              <span>Chép</span>
            </button>
          </div>
        </div>

        <div className="p-4 space-y-4 flex-1">
          {/* 1. Pending Invitations */}
          {pendingInvitations.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-900">
                  <Mail className="w-4 h-4 text-[#10B981]" />
                  <span>Lời mời ({pendingInvitations.length})</span>
                </div>
                <button
                  type="button"
                  onClick={() => void refreshGroupHub()}
                  className="text-[11px] font-bold text-slate-500 hover:text-slate-800 inline-flex items-center gap-1"
                >
                  <RefreshCw className="w-3 h-3" />
                  Làm mới
                </button>
              </div>

              {pendingInvitations.map((inv) => (
                <div
                  key={inv.id}
                  className="rounded-2xl border-2 border-emerald-300 bg-emerald-50/70 p-3 shadow-xs flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-black text-emerald-950 truncate">
                      {inv.unitName}
                    </div>
                    <div className="text-[11px] text-emerald-800 truncate">
                      Mời bởi {inv.invitedByName}
                    </div>
                  </div>
                  <div className="flex gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          await acceptInvitation(inv.id);
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="px-3 py-2 rounded-xl bg-[#10B981] hover:bg-[#059669] text-white text-xs font-extrabold flex items-center gap-1"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Tham gia</span>
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void declineInvitation(inv.id)}
                      className="px-2.5 py-2 rounded-xl bg-white border border-slate-300 text-slate-600 text-xs font-bold"
                    >
                      Từ chối
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* 2. Guard Groups List */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-800">
                <Building2 className="w-4 h-4 text-[#FF1744]" />
                <span>Nhóm gác ({visibleUnits.length})</span>
              </div>
              {pendingInvitations.length === 0 && (
                <button
                  type="button"
                  onClick={() => void refreshGroupHub()}
                  className="text-[11px] font-bold text-slate-500 hover:text-slate-800 inline-flex items-center gap-1"
                >
                  <RefreshCw className="w-3 h-3" />
                  Làm mới
                </button>
              )}
            </div>

            {visibleUnits.length === 0 ? (
              <div className="bg-white rounded-2xl border border-dashed border-slate-300 py-5 px-4 text-center text-xs font-semibold text-slate-500">
                Chưa có nhóm gác nào
              </div>
            ) : (
              <div className="space-y-2.5">
                {visibleUnits.map((u) => {
                  const isGroupAdmin = u.role === 'admin';
                  return (
                    <div
                      key={u.unitId}
                      className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-xs space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-sm font-black text-slate-900 truncate">
                            {u.unitName}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-extrabold ${
                                isGroupAdmin
                                  ? 'bg-[#FF1744]/10 text-[#FF1744]'
                                  : 'bg-slate-100 text-slate-700'
                              }`}
                            >
                              {u.isOwner ? (
                                <Crown className="w-3 h-3" />
                              ) : (
                                <Shield className="w-3 h-3" />
                              )}
                              {isGroupAdmin ? 'Quản trị viên' : 'Thành viên'}
                            </span>

                            {u.isGuest ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-100 text-amber-900 text-[10px] font-bold">
                                <UserX className="w-3 h-3" />
                                Khách
                              </span>
                            ) : u.linkedPersonName ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-800 text-[10px] font-bold">
                                <UserCheck className="w-3 h-3" />
                                {u.linkedPersonName}
                              </span>
                            ) : (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-lg bg-amber-50 text-amber-800 text-[10px] font-bold">
                                Chưa chọn tên
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => void toggleHideUnit(u.unitId, true)}
                            title="Ẩn nhóm"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                          >
                            <EyeOff className="w-4 h-4" />
                          </button>
                          {isGroupAdmin && (
                            <button
                              type="button"
                              onClick={() =>
                                openConfirm({
                                  title: `Xóa nhóm "${u.unitName}"`,
                                  message: 'Toàn bộ lịch và thành viên nhóm sẽ bị xóa.',
                                  confirmLabel: 'Xóa nhóm',
                                  tone: 'danger',
                                  onConfirm: () => void deleteUnitById(u.unitId),
                                })
                              }
                              title="Xóa nhóm"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => void enterUnit(u.unitId)}
                        className="w-full py-2.5 rounded-xl bg-[#10B981] hover:bg-[#059669] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <span>Vào xem lịch</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* 3. Create or Join Card */}
          <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-xs space-y-3">
            <div className="grid grid-cols-2 bg-slate-100 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setActionTab('create')}
                className={`py-2 rounded-[10px] text-xs font-extrabold transition-all ${
                  actionTab === 'create'
                    ? 'bg-white text-[#111318] shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Tạo nhóm
              </button>
              <button
                type="button"
                onClick={() => setActionTab('join')}
                className={`py-2 rounded-[10px] text-xs font-extrabold transition-all ${
                  actionTab === 'join'
                    ? 'bg-white text-[#111318] shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Tham gia
              </button>
            </div>

            {actionTab === 'create' ? (
              <form onSubmit={handleCreate} className="space-y-2.5">
                <input
                  type="text"
                  required
                  placeholder="Tên nhóm gác..."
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
                  <span>Nạp dữ liệu mẫu 2026</span>
                </label>

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-2.5 rounded-xl bg-[#FF1744] hover:bg-[#D5002F] disabled:opacity-60 text-white text-xs font-extrabold flex items-center justify-center gap-1.5"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>Tạo nhóm</span>
                </button>
              </form>
            ) : (
              <form onSubmit={handleJoin} className="space-y-2.5">
                <input
                  type="text"
                  required
                  placeholder="Mã nhóm (vd: GAC-XXXX)"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-extrabold tracking-widest uppercase outline-none focus:ring-2 focus:ring-[#10B981]"
                />

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-2.5 rounded-xl bg-[#10B981] hover:bg-[#059669] disabled:opacity-60 text-white text-xs font-extrabold flex items-center justify-center gap-1.5"
                >
                  <KeyRound className="w-4 h-4" />
                  <span>Tham gia nhóm</span>
                </button>
              </form>
            )}
          </div>

          {/* 4. Hidden Groups Section */}
          {hiddenUnits.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <button
                type="button"
                onClick={() => setShowHidden((v) => !v)}
                className="w-full px-4 py-3 flex items-center justify-between text-xs font-bold text-slate-600 hover:bg-slate-50"
              >
                <span className="inline-flex items-center gap-1.5">
                  <EyeOff className="w-3.5 h-3.5 text-slate-400" />
                  Nhóm đã ẩn ({hiddenUnits.length})
                </span>
                {showHidden ? (
                  <ChevronUp className="w-4 h-4 text-slate-400" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-400" />
                )}
              </button>

              {showHidden && (
                <div className="px-4 pb-3 pt-1 border-t border-slate-100 space-y-2">
                  {hiddenUnits.map((u) => (
                    <div
                      key={u.unitId}
                      className="flex items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2"
                    >
                      <span className="text-xs font-bold text-slate-800 truncate">
                        {u.unitName}
                      </span>
                      <button
                        type="button"
                        onClick={() => void toggleHideUnit(u.unitId, false)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 text-[11px] font-extrabold hover:bg-emerald-100 shrink-0"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Hiện lại</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
