import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Building2,
  Check,
  Copy,
  Crown,
  Edit3,
  EyeOff,
  Link2,
  LogOut,
  Plus,
  RefreshCw,
  Send,
  Shield,
  Trash2,
  Unlink,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  UserX,
  X,
} from 'lucide-react';
import { formatShortNameFromFull } from '../../domain/personnel.utils';
import { authService } from '../../services/auth.service';
import { useDutyStore } from '../../store/useDutyStore';
import { AuthProviderId } from '../../types/duty.types';
import { BottomSheet } from '../common/BottomSheet';

export const AccountAndUnitsSheet: React.FC = () => {
  const activeModal = useDutyStore((s) => s.activeModal);
  const closeModal = useDutyStore((s) => s.closeModal);
  const authUser = useDutyStore((s) => s.authUser);
  const units = useDutyStore((s) => s.units);
  const unitMembers = useDutyStore((s) => s.unitMembers);
  const unitPendingInvitations = useDutyStore((s) => s.unitPendingInvitations);
  const activeUnitId = useDutyStore((s) => s.activeUnitId);
  const personnel = useDutyStore((s) => s.personnel);
  const linkOAuthProvider = useDutyStore((s) => s.linkOAuthProvider);
  const unlinkOAuthProvider = useDutyStore((s) => s.unlinkOAuthProvider);
  const setOrUpdateEmailPassword = useDutyStore((s) => s.setOrUpdateEmailPassword);
  const updateAccountProfileName = useDutyStore((s) => s.updateAccountProfileName);
  const enterUnit = useDutyStore((s) => s.enterUnit);
  const exitActiveUnit = useDutyStore((s) => s.exitActiveUnit);
  const createUnit = useDutyStore((s) => s.createUnit);
  const inviteMemberByQuery = useDutyStore((s) => s.inviteMemberByQuery);
  const cancelUnitInvitation = useDutyStore((s) => s.cancelUnitInvitation);
  const linkPersonInActiveUnit = useDutyStore((s) => s.linkPersonInActiveUnit);
  const selectGuestModeInActiveUnit = useDutyStore(
    (s) => s.selectGuestModeInActiveUnit
  );
  const adminAssignMemberPerson = useDutyStore((s) => s.adminAssignMemberPerson);
  const adminCreatePersonAndAssign = useDutyStore(
    (s) => s.adminCreatePersonAndAssign
  );
  const regenerateActiveUnitInviteCode = useDutyStore(
    (s) => s.regenerateActiveUnitInviteCode
  );
  const toggleHideUnit = useDutyStore((s) => s.toggleHideUnit);
  const deleteUnitById = useDutyStore((s) => s.deleteUnitById);
  const loadActiveUnitMembers = useDutyStore((s) => s.loadActiveUnitMembers);
  const loadActiveUnitPendingInvitations = useDutyStore(
    (s) => s.loadActiveUnitPendingInvitations
  );
  const renameActiveUnit = useDutyStore((s) => s.renameActiveUnit);
  const updateUnitMemberRole = useDutyStore((s) => s.updateUnitMemberRole);
  const removeUnitMember = useDutyStore((s) => s.removeUnitMember);
  const signOutAccount = useDutyStore((s) => s.signOutAccount);
  const openConfirm = useDutyStore((s) => s.openConfirm);
  const showToast = useDutyStore((s) => s.showToast);

  // Account editing states
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [showEmailForm, setShowEmailForm] = useState(false);
  const [emailDraft, setEmailDraft] = useState('');
  const [passwordDraft, setPasswordDraft] = useState('');
  const [linkingGoogle, setLinkingGoogle] = useState(false);
  const [linkEmailDraft, setLinkEmailDraft] = useState('');

  // Active group editing & invitation
  const [renamingUnit, setRenamingUnit] = useState(false);
  const [unitNameDraft, setUnitNameDraft] = useState('');
  const [inviteQuery, setInviteQuery] = useState('');
  const [creatingForUserId, setCreatingForUserId] = useState<string | null>(null);
  const [newPersonFull, setNewPersonFull] = useState('');
  const [newPersonShort, setNewPersonShort] = useState('');

  // Quick create group
  const [showCreate, setShowCreate] = useState(false);
  const [newUnitName, setNewUnitName] = useState('');
  const [newUnitSample, setNewUnitSample] = useState(false);

  const [copiedField, setCopiedField] = useState<'account' | 'unit' | null>(null);

  const isTestSandbox = authService.isTestSandbox();

  useEffect(() => {
    if (activeModal === 'accountUnits' && activeUnitId) {
      void loadActiveUnitMembers();
      void loadActiveUnitPendingInvitations();
    }
  }, [
    activeModal,
    activeUnitId,
    loadActiveUnitMembers,
    loadActiveUnitPendingInvitations,
  ]);

  if (!authUser) return null;

  const activeUnit = units.find((u) => u.unitId === activeUnitId) || null;
  const isCurrentUnitAdmin = activeUnit?.role === 'admin';
  const visibleUnits = units.filter((u) => !u.isHidden);

  const handleCopyText = async (
    val: string,
    label: string,
    field: 'account' | 'unit'
  ) => {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 1500);
      showToast(`Đã chép ${label}: ${val}`, 'success');
    } catch {
      showToast(`${label}: ${val}`, 'info');
    }
  };

  const providers: Array<{ id: AuthProviderId; label: string; colorClass: string }> = [
    { id: 'email', label: 'Email & Mật khẩu', colorClass: 'bg-slate-800 text-white' },
    { id: 'google', label: 'Google', colorClass: 'bg-rose-500 text-white' },
  ];

  const userInitial = authUser.fullName.trim().charAt(0).toUpperCase() || 'G';

  return (
    <BottomSheet
      open={activeModal === 'accountUnits'}
      onClose={closeModal}
      title="Nhóm gác & Tài khoản"
      subtitle={`${authUser.fullName} • ${authUser.accountCode}`}
    >
      <div className="p-4 space-y-4">
        {/* 1. Account, Account Code & Email/Google Linking */}
        <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3.5 space-y-2.5">
          <div className="flex items-center gap-3 min-w-0">
            {authUser.avatarUrl ? (
              <img
                src={authUser.avatarUrl}
                alt={authUser.fullName}
                className="w-10 h-10 rounded-full object-cover ring-2 ring-white shadow-xs shrink-0"
              />
            ) : (
              <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-800 font-black text-sm flex items-center justify-center ring-2 ring-white shrink-0">
                {userInitial}
              </div>
            )}
            <div className="min-w-0 flex-1">
              {editingName ? (
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={nameDraft}
                    onChange={(e) => setNameDraft(e.target.value)}
                    className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-bold outline-none"
                    placeholder="Họ tên..."
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await updateAccountProfileName(nameDraft);
                      if (ok) setEditingName(false);
                    }}
                    className="px-2 py-1 rounded-lg bg-[#10B981] text-white text-[10px] font-extrabold"
                  >
                    Lưu
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingName(false)}
                    className="px-2 py-1 rounded-lg bg-slate-200 text-slate-700 text-[10px] font-bold"
                  >
                    Hủy
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-1.5">
                  <div className="text-sm font-black text-slate-900 truncate">
                    {authUser.fullName}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setNameDraft(authUser.fullName);
                      setEditingName(true);
                    }}
                    title="Đổi tên"
                    className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70"
                  >
                    <Edit3 className="w-3 h-3" />
                  </button>
                </div>
              )}
              <div className="text-[11px] text-slate-500 truncate">
                {authUser.email ||
                  (authUser.isAnonymous ? 'Đang dùng mã đăng nhập nhanh' : '')}
              </div>
            </div>
          </div>

          {/* Personal Account Code */}
          <div className="flex items-center justify-between bg-white border border-slate-200/80 rounded-xl px-3 py-2 gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[11px] font-bold text-slate-500">Mã cá nhân:</span>
              <span className="text-xs font-black tracking-widest text-slate-900">
                {authUser.accountCode}
              </span>
            </div>
            <button
              type="button"
              onClick={() =>
                void handleCopyText(authUser.accountCode, 'mã cá nhân', 'account')
              }
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-[11px] font-bold text-slate-700 hover:bg-slate-100 shrink-0"
            >
              {copiedField === 'account' ? (
                <Check className="w-3 h-3 text-[#10B981]" />
              ) : (
                <Copy className="w-3 h-3 text-[#10B981]" />
              )}
              <span>{copiedField === 'account' ? 'Đã chép' : 'Chép'}</span>
            </button>
          </div>

          {authUser.isAnonymous && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-[11px] font-semibold text-amber-900 leading-relaxed">
              Đang đăng nhập nhanh bằng mã — Liên kết Google hoặc gắn Email bên dưới để giữ quyền vào nhóm vĩnh viễn kể cả khi mã bị thu hồi.
            </div>
          )}

          <div className="pt-0.5 space-y-1.5">
            <div className="text-[11px] font-bold text-slate-600 flex items-center gap-1">
              <Link2 className="w-3.5 h-3.5 text-[#10B981]" />
              <span>Liên kết đăng nhập</span>
            </div>

            {providers.map((p) => {
              const linked = authUser.linkedProviders.includes(p.id);
              const linkedEmail = authUser.providerEmails?.[p.id];
              const canUnlink =
                linked && authUser.linkedProviders.length > 1 && p.id === 'google';

              return (
                <div
                  key={p.id}
                  className="bg-white border border-slate-200 rounded-xl px-3 py-2 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-6 h-6 rounded-lg text-[10px] font-black flex items-center justify-center shrink-0 ${p.colorClass}`}
                      >
                        {p.id === 'google' ? 'G' : '@'}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-800">{p.label}</div>
                        {linked && linkedEmail && (
                          <div className="text-[10px] text-slate-500 truncate">
                            {linkedEmail}
                          </div>
                        )}
                      </div>
                    </div>

                    {p.id === 'email' ? (
                      <div className="flex items-center gap-1.5 shrink-0">
                        {linked && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-lg">
                            <Check className="w-3 h-3" />
                            Đã gắn
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setEmailDraft(authUser.email || '');
                            setPasswordDraft('');
                            setShowEmailForm((v) => !v);
                          }}
                          className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-extrabold"
                        >
                          {linked ? 'Đổi MK' : 'Gắn Email'}
                        </button>
                      </div>
                    ) : linked ? (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-lg">
                          <Check className="w-3 h-3" />
                          Đã liên kết
                        </span>
                        {canUnlink && (
                          <button
                            type="button"
                            onClick={() =>
                              openConfirm({
                                title: 'Hủy liên kết Google',
                                message: 'Bạn có chắc muốn hủy liên kết tài khoản Google này?',
                                confirmLabel: 'Hủy liên kết',
                                tone: 'warning',
                                onConfirm: () => void unlinkOAuthProvider('google'),
                              })
                            }
                            title="Hủy liên kết"
                            className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                          >
                            <Unlink className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          if (isTestSandbox) {
                            setLinkingGoogle(true);
                            setLinkEmailDraft(authUser.email || '');
                          } else {
                            void linkOAuthProvider('google');
                          }
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[#FF1744]/10 hover:bg-[#FF1744]/20 text-[#FF1744] text-[11px] font-extrabold shrink-0"
                      >
                        Liên kết
                      </button>
                    )}
                  </div>

                  {p.id === 'email' && showEmailForm && (
                    <div className="pt-1.5 border-t border-slate-100 space-y-2">
                      <input
                        type="email"
                        value={emailDraft}
                        onChange={(e) => setEmailDraft(e.target.value)}
                        placeholder="Email..."
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold outline-none"
                      />
                      <input
                        type="password"
                        value={passwordDraft}
                        onChange={(e) => setPasswordDraft(e.target.value)}
                        placeholder="Mật khẩu mới (tối thiểu 6 ký tự)"
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold outline-none"
                      />
                      <div className="flex gap-1.5 justify-end">
                        <button
                          type="button"
                          onClick={() => setShowEmailForm(false)}
                          className="px-2.5 py-1 rounded-lg border border-slate-300 text-[11px] font-bold text-slate-600"
                        >
                          Hủy
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const ok = await setOrUpdateEmailPassword(
                              emailDraft,
                              passwordDraft
                            );
                            if (ok) {
                              setShowEmailForm(false);
                              setPasswordDraft('');
                            }
                          }}
                          className="px-3 py-1 rounded-lg bg-[#FF1744] text-white text-[11px] font-extrabold"
                        >
                          Lưu
                        </button>
                      </div>
                    </div>
                  )}

                  {isTestSandbox && p.id === 'google' && linkingGoogle && !linked && (
                    <div className="pt-1.5 border-t border-slate-100 flex gap-1.5">
                      <input
                        type="email"
                        value={linkEmailDraft}
                        onChange={(e) => setLinkEmailDraft(e.target.value)}
                        placeholder="Email Google..."
                        className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold outline-none"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          const ok = await linkOAuthProvider('google', linkEmailDraft);
                          if (ok) setLinkingGoogle(false);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-[#10B981] text-white text-[11px] font-extrabold"
                      >
                        Gắn
                      </button>
                      <button
                        type="button"
                        onClick={() => setLinkingGoogle(false)}
                        className="px-2 py-1.5 rounded-lg bg-slate-100 text-slate-600 text-[11px] font-bold"
                      >
                        Hủy
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* 2. Active Guard Group: Code, Invites, Identity & Member Assignment */}
        {activeUnit && (
          <div className="rounded-2xl border border-slate-200 bg-white p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              {renamingUnit ? (
                <div className="flex items-center gap-1.5 flex-1">
                  <input
                    type="text"
                    value={unitNameDraft}
                    onChange={(e) => setUnitNameDraft(e.target.value)}
                    className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-bold outline-none"
                    placeholder="Tên nhóm gác..."
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await renameActiveUnit(unitNameDraft);
                      if (ok) setRenamingUnit(false);
                    }}
                    className="px-2 py-1 rounded-lg bg-[#10B981] text-white text-[10px] font-extrabold"
                  >
                    Lưu
                  </button>
                  <button
                    type="button"
                    onClick={() => setRenamingUnit(false)}
                    className="px-2 py-1 rounded-lg bg-slate-100 text-slate-600 text-[10px] font-bold"
                  >
                    Hủy
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 min-w-0">
                  <Building2 className="w-4 h-4 text-[#FF1744] shrink-0" />
                  <span className="text-xs font-extrabold text-slate-900 truncate">
                    {activeUnit.unitName}
                  </span>
                  {isCurrentUnitAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        setUnitNameDraft(activeUnit.unitName);
                        setRenamingUnit(true);
                      }}
                      title="Đổi tên nhóm"
                      className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                    >
                      <Edit3 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              )}

              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-extrabold shrink-0 ${
                  isCurrentUnitAdmin
                    ? 'bg-[#FF1744]/10 text-[#FF1744]'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                {activeUnit.isOwner ? (
                  <Crown className="w-3 h-3" />
                ) : (
                  <Shield className="w-3 h-3" />
                )}
                {isCurrentUnitAdmin ? 'Quản trị viên' : 'Thành viên'}
              </span>
            </div>

            {/* Group Join Code */}
            <div className="flex items-center justify-between bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-[11px] font-bold text-slate-500">Mã nhóm:</span>
                <span className="text-xs font-black tracking-widest text-slate-900">
                  {activeUnit.inviteCode}
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {isCurrentUnitAdmin && (
                  <button
                    type="button"
                    onClick={() =>
                      openConfirm({
                        title: 'Đổi mã nhóm',
                        message: 'Tạo mã nhóm mới và hủy mã cũ?',
                        confirmLabel: 'Đổi mã',
                        tone: 'warning',
                        onConfirm: () => void regenerateActiveUnitInviteCode(),
                      })
                    }
                    title="Đổi mã nhóm"
                    className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 hover:bg-slate-100"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    void handleCopyText(activeUnit.inviteCode, 'mã nhóm', 'unit')
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
                >
                  {copiedField === 'unit' ? (
                    <Check className="w-3 h-3 text-[#10B981]" />
                  ) : (
                    <Copy className="w-3 h-3 text-[#10B981]" />
                  )}
                  <span>{copiedField === 'unit' ? 'Đã chép' : 'Chép'}</span>
                </button>
              </div>
            </div>

            {/* Admin: Invite Member by Gmail or Personal Account Code */}
            {isCurrentUnitAdmin && (
              <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-2.5 space-y-2">
                <div className="text-[11px] font-extrabold text-emerald-950 flex items-center gap-1">
                  <UserPlus className="w-3.5 h-3.5 text-[#10B981]" />
                  <span>Mời thành viên</span>
                </div>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    placeholder="Gmail hoặc mã TK-..."
                    value={inviteQuery}
                    onChange={(e) => setInviteQuery(e.target.value)}
                    className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold outline-none focus:ring-2 focus:ring-[#10B981]"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      if (!inviteQuery.trim()) return;
                      const ok = await inviteMemberByQuery(inviteQuery);
                      if (ok) setInviteQuery('');
                    }}
                    className="px-3 py-2 rounded-xl bg-[#10B981] hover:bg-[#059669] text-white text-xs font-extrabold inline-flex items-center gap-1 shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Mời</span>
                  </button>
                </div>

                {unitPendingInvitations.length > 0 && (
                  <div className="space-y-1 pt-0.5">
                    {unitPendingInvitations.map((inv) => (
                      <div
                        key={inv.id}
                        className="flex items-center justify-between gap-2 bg-white border border-emerald-200/80 rounded-lg px-2.5 py-1.5"
                      >
                        <span className="text-[11px] font-bold text-slate-700 truncate">
                          {inv.targetAccountCode || inv.targetEmail}
                        </span>
                        <button
                          type="button"
                          onClick={() => void cancelUnitInvitation(inv.id)}
                          className="text-[10px] font-bold text-rose-600 hover:underline shrink-0"
                        >
                          Hủy
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Self Identity Selector + Guest Switch */}
            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold text-slate-600 flex items-center gap-1">
                <UserCheck className="w-3.5 h-3.5 text-[#10B981]" />
                <span>Tên của bạn</span>
              </label>
              <div className="flex gap-1.5">
                <select
                  value={activeUnit.isGuest ? '' : activeUnit.linkedPersonName || ''}
                  onChange={(e) => void linkPersonInActiveUnit(e.target.value)}
                  className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 outline-none focus:ring-2 focus:ring-[#10B981]"
                >
                  <option value="">
                    {activeUnit.isGuest ? '— Chế độ Khách —' : '— Chưa chọn —'}
                  </option>
                  {personnel.map((p) => (
                    <option key={p.name} value={p.name}>
                      {p.name}
                      {p.fullName && p.fullName !== p.name ? ` (${p.fullName})` : ''}
                    </option>
                  ))}
                </select>
                {!activeUnit.isGuest && (
                  <button
                    type="button"
                    onClick={() => void selectGuestModeInActiveUnit()}
                    className="px-2.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-[11px] font-extrabold inline-flex items-center gap-1 shrink-0"
                  >
                    <UserX className="w-3.5 h-3.5" />
                    <span>Khách</span>
                  </button>
                )}
              </div>
            </div>

            {/* Group Members List + Admin Assignment / Create New Person */}
            {unitMembers.length > 0 && (
              <div className="pt-2 border-t border-slate-100 space-y-2">
                <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-slate-700">
                  <Users className="w-3.5 h-3.5 text-[#FF1744]" />
                  <span>Thành viên ({unitMembers.length})</span>
                </div>
                <div className="space-y-2 max-h-60 overflow-y-auto pr-0.5">
                  {unitMembers.map((m) => {
                    const isSelf = m.userId === authUser.id;
                    const isCreatingHere = creatingForUserId === m.userId;

                    return (
                      <div
                        key={m.userId}
                        className="bg-slate-50 border border-slate-200/80 rounded-xl p-2.5 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-800 truncate flex items-center gap-1">
                              <span>{m.displayName}</span>
                              {isSelf && (
                                <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800">
                                  Bạn
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] text-slate-500 truncate">
                              {m.email}
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            {isCurrentUnitAdmin && !m.isOwner ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void updateUnitMemberRole(
                                      m.userId,
                                      m.role === 'admin' ? 'member' : 'admin'
                                    )
                                  }
                                  className={`px-2 py-1 rounded-lg text-[10px] font-extrabold ${
                                    m.role === 'admin'
                                      ? 'bg-[#FF1744]/10 text-[#FF1744]'
                                      : 'bg-white border border-slate-200 text-slate-600'
                                  }`}
                                >
                                  {m.role === 'admin' ? 'Quản trị' : 'Thành viên'}
                                </button>
                                {!isSelf && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      openConfirm({
                                        title: 'Xóa thành viên',
                                        message: `Xóa ${m.displayName} khỏi nhóm?`,
                                        confirmLabel: 'Xóa',
                                        tone: 'danger',
                                        onConfirm: () => void removeUnitMember(m.userId),
                                      })
                                    }
                                    title="Xóa thành viên"
                                    className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                                  >
                                    <UserMinus className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </>
                            ) : (
                              <span
                                className={`px-2 py-0.5 rounded-lg text-[10px] font-extrabold ${
                                  m.role === 'admin'
                                    ? 'bg-[#FF1744]/10 text-[#FF1744]'
                                    : 'bg-slate-200/70 text-slate-600'
                                }`}
                              >
                                {m.role === 'admin' ? 'Quản trị' : 'Thành viên'}
                              </span>
                            )}
                          </div>
                        </div>

                        {isCurrentUnitAdmin ? (
                          <div className="space-y-1.5">
                            <div className="flex items-center gap-1.5">
                              <select
                                value={m.isGuest ? '' : m.linkedPersonName || ''}
                                onChange={(e) =>
                                  void adminAssignMemberPerson(m.userId, e.target.value)
                                }
                                className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-800 outline-none"
                              >
                                <option value="">
                                  {m.isGuest ? '— Khách —' : '— Chưa gắn tên —'}
                                </option>
                                {personnel.map((p) => (
                                  <option key={p.name} value={p.name}>
                                    {p.name}
                                    {p.fullName && p.fullName !== p.name
                                      ? ` (${p.fullName})`
                                      : ''}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                onClick={() => {
                                  if (isCreatingHere) {
                                    setCreatingForUserId(null);
                                  } else {
                                    setCreatingForUserId(m.userId);
                                    setNewPersonFull(m.displayName);
                                    setNewPersonShort(
                                      formatShortNameFromFull(m.displayName)
                                    );
                                  }
                                }}
                                className="px-2 py-1.5 rounded-lg bg-[#FF1744]/10 hover:bg-[#FF1744]/20 text-[#FF1744] text-[10px] font-extrabold shrink-0"
                              >
                                + Tạo tên
                              </button>
                            </div>

                            {isCreatingHere && (
                              <div className="rounded-lg bg-white border border-slate-200 p-2 space-y-1.5">
                                <div className="flex items-center justify-between">
                                  <span className="text-[10px] font-bold text-slate-600">
                                    Thêm vào quân số &amp; gắn luôn:
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => setCreatingForUserId(null)}
                                    className="text-slate-400 hover:text-slate-600"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                </div>
                                <div className="grid grid-cols-2 gap-1.5">
                                  <input
                                    type="text"
                                    placeholder="Họ và tên..."
                                    value={newPersonFull}
                                    onChange={(e) => {
                                      setNewPersonFull(e.target.value);
                                      setNewPersonShort(
                                        formatShortNameFromFull(e.target.value)
                                      );
                                    }}
                                    className="rounded-lg border border-slate-300 px-2 py-1 text-[11px] font-semibold outline-none"
                                  />
                                  <input
                                    type="text"
                                    placeholder="Tên rút gọn..."
                                    value={newPersonShort}
                                    onChange={(e) => setNewPersonShort(e.target.value)}
                                    className="rounded-lg border border-slate-300 px-2 py-1 text-[11px] font-bold outline-none"
                                  />
                                </div>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const ok = await adminCreatePersonAndAssign(
                                      m.userId,
                                      newPersonFull,
                                      newPersonShort
                                    );
                                    if (ok) setCreatingForUserId(null);
                                  }}
                                  className="w-full py-1.5 rounded-lg bg-[#10B981] text-white text-[11px] font-extrabold"
                                >
                                  Tạo &amp; Gắn
                                </button>
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="text-[10px]">
                            {m.isGuest ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-bold">
                                <UserX className="w-3 h-3" />
                                Khách
                              </span>
                            ) : m.linkedPersonName ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 font-bold">
                                <UserCheck className="w-3 h-3" />
                                {m.linkedPersonName}
                              </span>
                            ) : (
                              <span className="text-slate-400">Chưa gắn tên</span>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Group Actions: Hide (everybody) or Delete (Admin only) */}
            <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => void toggleHideUnit(activeUnit.unitId, true)}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600 hover:text-slate-900"
              >
                <EyeOff className="w-3.5 h-3.5" />
                <span>Ẩn nhóm</span>
              </button>

              {isCurrentUnitAdmin && (
                <button
                  type="button"
                  onClick={() =>
                    openConfirm({
                      title: `Xóa nhóm "${activeUnit.unitName}"`,
                      message: 'Toàn bộ lịch và thành viên nhóm sẽ bị xóa.',
                      confirmLabel: 'Xóa nhóm',
                      tone: 'danger',
                      onConfirm: () => void deleteUnitById(activeUnit.unitId),
                    })
                  }
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600 hover:underline"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Xóa nhóm</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* 3. Back to Group Hub & Quick Switch */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold text-slate-800">
              Nhóm gác ({visibleUnits.length})
            </span>
            <button
              type="button"
              onClick={() => setShowCreate((v) => !v)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#FF1744]/10 text-[#FF1744] text-[10px] font-extrabold"
            >
              <Plus className="w-3 h-3" />
              Tạo mới
            </button>
          </div>

          {showCreate && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 space-y-2">
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Tên nhóm..."
                  value={newUnitName}
                  onChange={(e) => setNewUnitName(e.target.value)}
                  className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold outline-none"
                />
                <button
                  type="button"
                  onClick={async () => {
                    if (!newUnitName.trim()) return;
                    const ok = await createUnit(newUnitName, newUnitSample);
                    if (ok) {
                      setNewUnitName('');
                      setShowCreate(false);
                    }
                  }}
                  className="px-3 py-2 rounded-xl bg-[#FF1744] text-white text-xs font-bold"
                >
                  Tạo
                </button>
              </div>
              <label className="flex items-center gap-2 text-[11px] font-semibold text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newUnitSample}
                  onChange={(e) => setNewUnitSample(e.target.checked)}
                  className="w-3.5 h-3.5 accent-[#FF1744]"
                />
                <span>Dữ liệu mẫu 2026</span>
              </label>
            </div>
          )}

          {activeUnitId && (
            <button
              type="button"
              onClick={exitActiveUnit}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-extrabold text-slate-700 flex items-center justify-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Về Trang chủ Nhóm gác</span>
            </button>
          )}

          {visibleUnits.length > 0 && (
            <div className="space-y-1.5">
              {visibleUnits.map((u) => {
                const isAct = u.unitId === activeUnitId;
                return (
                  <button
                    key={u.unitId}
                    type="button"
                    onClick={() => {
                      if (!isAct) void enterUnit(u.unitId);
                    }}
                    className={`w-full px-3 py-2.5 rounded-xl border text-left flex items-center justify-between transition-colors ${
                      isAct
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-950 font-bold'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span className="text-xs truncate">{u.unitName}</span>
                    <span className="text-[10px] font-bold opacity-75">
                      {isAct
                        ? 'Đang mở'
                        : u.role === 'admin'
                        ? 'Quản trị'
                        : 'Thành viên'}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* 4. Sign out */}
        <button
          type="button"
          onClick={() => void signOutAccount()}
          className="w-full py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-[#FF1744] text-xs font-extrabold flex items-center justify-center gap-1.5"
        >
          <LogOut className="w-4 h-4" />
          <span>Đăng xuất</span>
        </button>
      </div>
    </BottomSheet>
  );
};
