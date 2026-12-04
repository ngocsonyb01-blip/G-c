import React, { useState } from 'react';
import {
  Building2,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  Mail,
  Plus,
  RefreshCw,
  Trash2,
  User,
} from 'lucide-react';
import { BottomSheet } from '../components/common/BottomSheet';
import { Toast } from '../components/layout/Toast';
import { authService } from '../services/auth.service';
import { useDutyStore } from '../store/useDutyStore';

const UNIT_TILE_THEMES = [
  {
    gradient: 'from-[#10B981] to-[#047857]',
    shadow: 'shadow-[0_12px_26px_-6px_rgba(16,185,129,0.45)]',
  },
  {
    gradient: 'from-[#FF1744] to-[#BE123C]',
    shadow: 'shadow-[0_12px_26px_-6px_rgba(255,23,68,0.42)]',
  },
  {
    gradient: 'from-[#1E293B] to-[#0F172A]',
    shadow: 'shadow-[0_12px_26px_-6px_rgba(15,23,42,0.40)]',
  },
  {
    gradient: 'from-[#0284C7] to-[#0369A1]',
    shadow: 'shadow-[0_12px_26px_-6px_rgba(2,132,199,0.42)]',
  },
];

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

  const [sheetMode, setSheetMode] = useState<'create' | 'join' | null>(null);
  const [unitName, setUnitName] = useState('');
  const [useSampleData, setUseSampleData] = useState(true);
  const [joinCode, setJoinCode] = useState('');
  const [showHidden, setShowHidden] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!authUser) return null;

  const visibleUnits = units.filter((u) => !u.isHidden);
  const hiddenUnits = units.filter((u) => u.isHidden);
  const isTestSandbox = authService.isTestSandbox();

  const handleCopyAccountCode = async () => {
    try {
      await navigator.clipboard.writeText(authUser.accountCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1500);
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
      if (ok) {
        setUnitName('');
        setSheetMode(null);
      }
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
      if (ok) {
        setJoinCode('');
        setSheetMode(null);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-[#EAECEF] flex justify-center">
      <div className="w-full max-w-[540px] min-h-[100dvh] bg-[#F8FAFC] shadow-xl relative flex flex-col safe-top">
        <Toast />

        {/* Clean Sticky Top Bar */}
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-4 py-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-full overflow-hidden ring-2 ring-slate-100 bg-slate-100 shrink-0">
                <img
                  src={authUser.avatarUrl || './app-icon.jpg'}
                  alt={authUser.fullName}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h1 className="text-sm font-black text-slate-900 truncate">
                    {authUser.fullName}
                  </h1>
                  {isTestSandbox && (
                    <span className="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[9px] font-black uppercase shrink-0">
                      TEST
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopyAccountCode()}
                  title="Chép mã định danh cá nhân"
                  className="mt-0.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 hover:bg-slate-200/80 text-[11px] font-bold text-slate-600 transition-colors"
                >
                  <span className="tracking-wider font-extrabold text-slate-800">
                    {authUser.accountCode}
                  </span>
                  {copiedCode ? (
                    <Check className="w-3 h-3 text-[#10B981]" />
                  ) : (
                    <Copy className="w-3 h-3 text-slate-400" />
                  )}
                </button>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => openModal('accountUnits')}
                className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200/80 text-slate-800 text-xs font-extrabold flex items-center gap-1.5 transition-colors"
              >
                <User className="w-3.5 h-3.5 text-[#10B981]" />
                <span>Tài khoản</span>
              </button>
              <button
                type="button"
                onClick={() => void signOutAccount()}
                title="Đăng xuất"
                className="p-2 rounded-xl bg-slate-100 hover:bg-rose-50 text-slate-500 hover:text-[#FF1744] transition-colors"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 px-4 py-4 flex flex-col gap-4">
          {/* 1. Pending Invitations */}
          {pendingInvitations.length > 0 && (
            <section className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-900">
                  <Mail className="w-3.5 h-3.5 text-[#10B981]" />
                  <span>Lời mời ({pendingInvitations.length})</span>
                </div>
                <button
                  type="button"
                  onClick={() => void refreshGroupHub()}
                  className="text-[11px] font-bold text-slate-500 hover:text-slate-800 inline-flex items-center gap-1"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Làm mới</span>
                </button>
              </div>

              {pendingInvitations.map((inv) => (
                <div
                  key={inv.id}
                  className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5 flex items-center justify-between gap-2.5 shadow-[0_1px_3px_rgba(16,185,129,0.08)]"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-black text-slate-900 truncate">
                      {inv.unitName}
                    </div>
                    <div className="text-[11px] text-emerald-800 truncate">
                      Từ {inv.invitedByName}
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
                      className="px-3 py-2 rounded-xl bg-[#10B981] hover:bg-[#059669] text-white text-xs font-extrabold"
                    >
                      Tham gia
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void declineInvitation(inv.id)}
                      className="px-2.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-600 text-xs font-bold hover:bg-slate-50"
                    >
                      Từ chối
                    </button>
                  </div>
                </div>
              ))}
            </section>
          )}

          {/* 2. Guard Groups List OR Clean Empty State */}
          {visibleUnits.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center px-4 py-10">
              <div className="w-16 h-16 rounded-2xl bg-emerald-50 border border-emerald-100 text-[#10B981] flex items-center justify-center shadow-xs mb-4">
                <Building2 className="w-8 h-8" />
              </div>
              <h2 className="text-base font-black text-slate-900">
                Chưa có nhóm gác
              </h2>
              <p className="text-xs text-slate-500 mt-1 max-w-[260px]">
                Tạo nhóm mới làm Quản trị viên hoặc nhập mã nhóm để tham gia
              </p>

              <div className="w-full max-w-[320px] grid grid-cols-2 gap-2.5 mt-6">
                <button
                  type="button"
                  onClick={() => setSheetMode('create')}
                  className="py-3 px-4 rounded-xl bg-gradient-to-r from-[#FF1744] to-[#E11D48] hover:opacity-95 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-sm transition-opacity"
                >
                  <Plus className="w-4 h-4" />
                  <span>Tạo nhóm</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSheetMode('join')}
                  className="py-3 px-4 rounded-xl bg-white hover:bg-slate-50 border border-slate-200/90 text-slate-800 text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-xs transition-colors"
                >
                  <KeyRound className="w-4 h-4 text-[#10B981]" />
                  <span>Nhập mã</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => void refreshGroupHub()}
                className="mt-5 inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-400 hover:text-slate-700 transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Kiểm tra lời mời</span>
              </button>
            </div>
          ) : (
            <section className="space-y-2.5">
              <div className="flex items-center justify-between px-0.5">
                <span className="text-xs font-extrabold text-slate-500 uppercase tracking-wider">
                  Nhóm gác · {visibleUnits.length}
                </span>
                <button
                  type="button"
                  onClick={() => void refreshGroupHub()}
                  className="text-[11px] font-bold text-slate-500 hover:text-slate-800 inline-flex items-center gap-1"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Làm mới</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3.5">
                {visibleUnits.map((u, idx) => {
                  const isGroupAdmin = u.role === 'admin';
                  const monogram = u.unitName.trim().charAt(0).toUpperCase() || 'G';
                  const identityLabel = u.isGuest
                    ? 'Khách'
                    : u.linkedPersonName || 'Chưa chọn tên';
                  const theme = UNIT_TILE_THEMES[idx % UNIT_TILE_THEMES.length];

                  return (
                    <div
                      key={u.unitId}
                      onClick={() => void enterUnit(u.unitId)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          void enterUnit(u.unitId);
                        }
                      }}
                      className={`bg-gradient-to-br ${theme.gradient} ${theme.shadow} aspect-square rounded-[24px] p-4 flex flex-col justify-between relative overflow-hidden cursor-pointer transition-all hover:-translate-y-0.5 active:scale-[0.97] text-white`}
                    >
                      <div className="pointer-events-none absolute -right-6 -top-6 w-24 h-24 rounded-full bg-white/10" />
                      <div className="pointer-events-none absolute -left-8 -bottom-8 w-24 h-24 rounded-full bg-black/10" />

                      {/* Top Row: Monogram & Compact Actions */}
                      <div className="relative z-10 flex items-start justify-between gap-2">
                        <div className="w-11 h-11 rounded-2xl bg-white/20 backdrop-blur-xs border border-white/25 text-white font-black text-lg flex items-center justify-center shadow-xs shrink-0">
                          {monogram}
                        </div>

                        <div
                          className="flex items-center gap-1 shrink-0"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => void toggleHideUnit(u.unitId, true)}
                            title="Ẩn nhóm"
                            className="p-1.5 rounded-xl bg-black/15 hover:bg-black/25 text-white/90 transition-colors"
                          >
                            <EyeOff className="w-3.5 h-3.5" />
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
                              className="p-1.5 rounded-xl bg-black/15 hover:bg-black/30 text-white/90 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Bottom Block: Group Title, Role & Linked Identity */}
                      <div className="relative z-10 space-y-2 min-w-0">
                        <div className="text-[15px] font-black leading-snug text-white line-clamp-2 drop-shadow-xs">
                          {u.unitName}
                        </div>

                        <div className="flex items-end justify-between gap-1.5">
                          <div className="min-w-0">
                            <span className="inline-flex items-center px-2 py-0.5 rounded-lg text-[10px] font-extrabold bg-white/20 text-white border border-white/15">
                              {isGroupAdmin ? 'Quản trị' : 'Thành viên'}
                            </span>
                            <div className="text-[11px] font-bold text-white/90 truncate mt-1">
                              {identityLabel}
                            </div>
                          </div>

                          <div className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center shrink-0">
                            <ChevronRight className="w-3.5 h-3.5 text-white" />
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* 3. Hidden Groups Section */}
          {hiddenUnits.length > 0 && (
            <section className="pt-1">
              <button
                type="button"
                onClick={() => setShowHidden((v) => !v)}
                className="w-full py-2 flex items-center justify-center gap-1.5 text-xs font-bold text-slate-400 hover:text-slate-600"
              >
                <EyeOff className="w-3.5 h-3.5" />
                <span>Nhóm đã ẩn ({hiddenUnits.length})</span>
                {showHidden ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>

              {showHidden && (
                <div className="mt-2 space-y-2">
                  {hiddenUnits.map((u) => (
                    <div
                      key={u.unitId}
                      className="flex items-center justify-between gap-2 bg-white border border-slate-200/80 rounded-xl px-3.5 py-2.5"
                    >
                      <span className="text-xs font-bold text-slate-700 truncate">
                        {u.unitName}
                      </span>
                      <button
                        type="button"
                        onClick={() => void toggleHideUnit(u.unitId, false)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-[11px] font-extrabold hover:bg-emerald-100 shrink-0"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Hiện lại</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </main>

        {/* Pinned Bottom Action Bar (when groups exist) */}
        {visibleUnits.length > 0 && (
          <footer className="sticky bottom-0 z-20 bg-white/95 backdrop-blur-md border-t border-slate-200/80 px-4 py-3 safe-bottom">
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setSheetMode('create')}
                className="py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#FF1744] to-[#E11D48] hover:opacity-95 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-sm"
              >
                <Plus className="w-4 h-4" />
                <span>Tạo nhóm</span>
              </button>
              <button
                type="button"
                onClick={() => setSheetMode('join')}
                className="py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200/80 text-slate-800 text-xs font-extrabold flex items-center justify-center gap-1.5"
              >
                <KeyRound className="w-4 h-4 text-[#10B981]" />
                <span>Nhập mã</span>
              </button>
            </div>
          </footer>
        )}

        {/* Create Group BottomSheet */}
        <BottomSheet
          open={sheetMode === 'create'}
          onClose={() => setSheetMode(null)}
          title="Tạo nhóm gác mới"
          headerClassName="bg-[#FF1744] text-white"
        >
          <form onSubmit={handleCreate} className="p-4 space-y-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5">
                Tên nhóm gác
              </label>
              <input
                type="text"
                required
                autoFocus
                placeholder="Ví dụ: Trạm K5, Đại đội 1..."
                value={unitName}
                onChange={(e) => setUnitName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 focus:bg-white px-3.5 py-2.5 text-sm font-semibold outline-none focus:ring-2 focus:ring-[#FF1744]"
              />
            </div>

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
              className="w-full py-3 rounded-xl bg-gradient-to-r from-[#FF1744] to-[#E11D48] disabled:opacity-60 text-white text-xs font-extrabold"
            >
              Tạo nhóm
            </button>
          </form>
        </BottomSheet>

        {/* Join Group BottomSheet */}
        <BottomSheet
          open={sheetMode === 'join'}
          onClose={() => setSheetMode(null)}
          title="Tham gia bằng mã"
        >
          <form onSubmit={handleJoin} className="p-4 space-y-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5">
                Mã nhóm (GAC-XXXX) hoặc mã 5 số
              </label>
              <input
                type="text"
                required
                autoFocus
                placeholder="GAC-XXXX hoặc 12345"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 focus:bg-white px-3.5 py-2.5 text-sm font-extrabold tracking-widest uppercase outline-none focus:ring-2 focus:ring-[#10B981]"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full py-3 rounded-xl bg-[#10B981] hover:bg-[#059669] disabled:opacity-60 text-white text-xs font-extrabold"
            >
              Tham gia nhóm
            </button>
          </form>
        </BottomSheet>
      </div>
    </div>
  );
};
