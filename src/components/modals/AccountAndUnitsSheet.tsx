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
  const [linkingOAuth, setLinkingOAuth] = useState<'google' | 'facebook' | null>(null);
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

  const handleCopyAccountCode = async () => {
    try {
      await navigator.clipboard.writeText(authUser.accountCode);
      showToast(`Đã chép mã định danh ${authUser.accountCode}`, 'success');
    } catch {
      showToast(`Mã định danh: ${authUser.accountCode}`, 'info');
    }
  };

  const providers: Array<{ id: AuthProviderId; label: string; colorClass: string }> = [
    { id: 'email', label: 'Email & Mật khẩu', colorClass: 'bg-slate-800 text-white' },
    { id: 'google', label: 'Google', colorClass: 'bg-rose-500 text-white' },
    { id: 'facebook', label: 'Facebook', colorClass: 'bg-[#1877F2] text-white' },
  ];

  return (
    <BottomSheet
      open={activeModal === 'accountUnits'}
      onClose={closeModal}
      title="Nhóm gác & Tài khoản"
      subtitle={`${authUser.fullName} • ${authUser.accountCode}`}
    >
      <div className="p-4 space-y-4">
        {/* 1. Account, Account Code & Identity Linking */}
        <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              {editingName ? (
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={nameDraft}
                    onChange={(e) => setNameDraft(e.target.value)}
                    className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-bold outline-none"
                    placeholder="Nhập họ tên..."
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
                    title="Đổi tên hiển thị"
                    className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70"
                  >
                    <Edit3 className="w-3 h-3" />
                  </button>
                </div>
              )}
              <div className="text-[11px] text-slate-500 truncate">{authUser.email}</div>
            </div>
            <span className="px-2 py-0.5 rounded-lg bg-emerald-100 text-emerald-800 text-[10px] font-extrabold shrink-0">
              1 tài khoản chung
            </span>
          </div>

          {/* Personal Account Code */}
          <div className="flex items-center justify-between bg-white border border-slate-200 rounded-xl px-3 py-2 gap-2">
            <div className="min-w-0">
              <div className="text-[10px] font-bold text-slate-500">
                Mã định danh tài khoản của bạn
              </div>
              <div className="text-xs font-black tracking-widest text-slate-900">
                {authUser.accountCode}
              </div>
            </div>
            <button
              type="button"
              onClick={() => void handleCopyAccountCode()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-100 shrink-0"
            >
              <Copy className="w-3.5 h-3.5 text-[#10B981]" />
              <span>Chép mã</span>
            </button>
          </div>

          <div className="pt-1 space-y-1.5">
            <div className="text-[11px] font-bold text-slate-600 flex items-center gap-1">
              <Link2 className="w-3.5 h-3.5 text-[#10B981]" />
              <span>Liên kết đăng nhập (vào cùng 1 dữ liệu từ mọi cách):</span>
            </div>

            {providers.map((p) => {
              const linked = authUser.linkedProviders.includes(p.id);
              const linkedEmail = authUser.providerEmails?.[p.id];
              const canUnlink =
                linked && authUser.linkedProviders.length > 1 && p.id !== 'email';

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
                        {p.id === 'google' ? 'G' : p.id === 'facebook' ? 'f' : '@'}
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
                          {linked ? 'Đổi MK' : 'Gắn Email/MK'}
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
                                title: `Hủy liên kết ${p.label}`,
                                message: `Sau khi hủy, bạn sẽ không thể dùng ${p.label} để vào tài khoản này cho đến khi liên kết lại.`,
                                confirmLabel: 'Hủy liên kết',
                                tone: 'warning',
                                onConfirm: () =>
                                  void unlinkOAuthProvider(p.id as 'google' | 'facebook'),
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
                            setLinkingOAuth(p.id as 'google' | 'facebook');
                            setLinkEmailDraft(authUser.email || '');
                          } else {
                            void linkOAuthProvider(p.id as 'google' | 'facebook');
                          }
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[#FF1744]/10 hover:bg-[#FF1744]/20 text-[#FF1744] text-[11px] font-extrabold shrink-0"
                      >
                        Liên kết ngay
                      </button>
                    )}
                  </div>

                  {p.id === 'email' && showEmailForm && (
                    <div className="pt-1.5 border-t border-slate-100 space-y-2">
                      <input
                        type="email"
                        value={emailDraft}
                        onChange={(e) => setEmailDraft(e.target.value)}
                        placeholder="Email đăng nhập..."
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
                          Lưu Email/MK
                        </button>
                      </div>
                    </div>
                  )}

                  {isTestSandbox && linkingOAuth === p.id && !linked && (
                    <div className="pt-1.5 border-t border-slate-100 space-y-1.5">
                      <div className="text-[10px] font-bold text-slate-500">
                        Nhập email {p.label} muốn liên kết vào tài khoản này (Sandbox):
                      </div>
                      <div className="flex gap-1.5">
                        <input
                          type="email"
                          value={linkEmailDraft}
                          onChange={(e) => setLinkEmailDraft(e.target.value)}
                          placeholder={`email@${p.id}.com`}
                          className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold outline-none"
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            const ok = await linkOAuthProvider(
                              p.id as 'google' | 'facebook',
                              linkEmailDraft
                            );
                            if (ok) setLinkingOAuth(null);
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-[#10B981] text-white text-[11px] font-extrabold"
                        >
                          Gắn
                        </button>
                        <button
                          type="button"
                          onClick={() => setLinkingOAuth(null)}
                          className="px-2 py-1.5 rounded-lg bg-slate-100 text-slate-600 text-[11px] font-bold"
                        >
                          Hủy
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* 2. Active Guard Group: Invites, Identity & Member Assignment */}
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
                      title="Đổi tên nhóm gác"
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

            {/* Admin: Invite Member by Gmail or Personal Account Code */}
            {isCurrentUnitAdmin && (
              <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-3 space-y-2">
                <div className="text-[11px] font-extrabold text-emerald-950 flex items-center gap-1">
                  <UserPlus className="w-3.5 h-3.5 text-[#10B981]" />
                  <span>Mời thành viên vào nhóm gác:</span>
                </div>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    placeholder="Nhập Gmail hoặc mã TK-XXXXXX..."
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
                  <div className="space-y-1 pt-1">
                    <div className="text-[10px] font-bold text-emerald-800">
                      Đang chờ đồng ý ({unitPendingInvitations.length}):
                    </div>
                    {unitPendingInvitations.map((inv) => (
                      <div
                        key={inv.id}
                        className="flex items-center justify-between gap-2 bg-white border border-emerald-200/80 rounded-lg px-2.5 py-1.5"
                      >
                        <span className="text-[11px] font-bold text-slate-700 truncate">
                          {inv.targetAccountCode
                            ? `${inv.targetAccountCode} (${inv.targetEmail || ''})`
                            : inv.targetEmail}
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
                <span>Danh tính của bạn trong danh sách nhóm gác:</span>
              </label>
              <div className="flex gap-1.5">
                <select
                  value={activeUnit.isGuest ? '' : activeUnit.linkedPersonName || ''}
                  onChange={(e) => void linkPersonInActiveUnit(e.target.value)}
                  className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 outline-none focus:ring-2 focus:ring-[#10B981]"
                >
                  <option value="">
                    {activeUnit.isGuest ? '— Đang ở Chế độ Khách —' : '— Chưa chọn tên —'}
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
                    title="Chưa có tên trong danh sách -> Vào Chế độ Khách"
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
                  <span>Thành viên nhóm ({unitMembers.length})</span>
                </div>
                <div className="space-y-2 max-h-64 overflow-y-auto pr-0.5">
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
                              {m.accountCode ? `${m.accountCode} • ` : ''}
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
                                  {m.role === 'admin' ? 'Quản trị viên' : 'Thành viên'}
                                </button>
                                {!isSelf && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      openConfirm({
                                        title: 'Xóa thành viên khỏi nhóm',
                                        message: `Xóa ${m.displayName} khỏi nhóm gác "${activeUnit.unitName}"?`,
                                        confirmLabel: 'Xóa',
                                        tone: 'danger',
                                        onConfirm: () => void removeUnitMember(m.userId),
                                      })
                                    }
                                    title="Xóa khỏi nhóm"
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
                                {m.isOwner
                                  ? 'Quản trị (Chủ nhóm)'
                                  : m.role === 'admin'
                                  ? 'Quản trị viên'
                                  : 'Thành viên'}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Member identity display / Admin assignment controls */}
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
                                  {m.isGuest
                                    ? '— Đang là Khách (chọn tên hoặc tạo mới) —'
                                    : '— Chưa gắn tên quân số —'}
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
                                    Tạo mới trong danh sách quân số &amp; gắn cho {m.displayName}:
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
                                    placeholder="Họ và tên đầy đủ..."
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
                                    placeholder="Tên rút gọn (vd: N.V.An)..."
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
                                  Tạo tên trong danh sách &amp; Gắn ngay
                                </button>
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="text-[10px]">
                            {m.isGuest ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-bold">
                                <UserX className="w-3 h-3" />
                                Chế độ Khách (chờ Quản trị viên thêm tên)
                              </span>
                            ) : m.linkedPersonName ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 font-bold">
                                <UserCheck className="w-3 h-3" />
                                Quân số: {m.linkedPersonName}
                              </span>
                            ) : (
                              <span className="text-slate-400">Chưa gắn tên quân số</span>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Group Actions: Hide (everybody) or Delete (Admin only) — NO Leave */}
            <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => void toggleHideUnit(activeUnit.unitId, true)}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600 hover:text-slate-900"
              >
                <EyeOff className="w-3.5 h-3.5" />
                <span>Ẩn nhóm khỏi trang chủ</span>
              </button>

              {isCurrentUnitAdmin && (
                <button
                  type="button"
                  onClick={() =>
                    openConfirm({
                      title: `Xóa nhóm gác "${activeUnit.unitName}"`,
                      message:
                        'Toàn bộ lịch gác, quân số và thành viên của nhóm này sẽ bị xóa vĩnh viễn!',
                      confirmLabel: 'Xóa vĩnh viễn',
                      tone: 'danger',
                      onConfirm: () => void deleteUnitById(activeUnit.unitId),
                    })
                  }
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600 hover:underline"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Xóa nhóm gác</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* 3. Back to Group Hub & Quick Switch */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold text-slate-800">
              Chuyển nhanh nhóm gác ({visibleUnits.length})
            </span>
            <button
              type="button"
              onClick={() => setShowCreate((v) => !v)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#FF1744]/10 text-[#FF1744] text-[10px] font-extrabold"
            >
              <Plus className="w-3 h-3" />
              Tạo nhóm mới
            </button>
          </div>

          {showCreate && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 space-y-2">
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Tên nhóm gác mới..."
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
                <span>Nạp sẵn dữ liệu mẫu 2026</span>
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
              <span>Về trang danh sách nhóm gác</span>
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
                        ? 'Quản trị viên'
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
          <span>Đăng xuất tài khoản</span>
        </button>
      </div>
    </BottomSheet>
  );
};
