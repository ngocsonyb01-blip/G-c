import React, { useEffect, useState } from 'react';
import {
  Building2,
  Check,
  Copy,
  Crown,
  Edit3,
  KeyRound,
  Link2,
  LogOut,
  Plus,
  RefreshCw,
  Shield,
  Trash2,
  Unlink,
  UserCheck,
  UserMinus,
  Users,
} from 'lucide-react';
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
  const activeUnitId = useDutyStore((s) => s.activeUnitId);
  const personnel = useDutyStore((s) => s.personnel);
  const linkOAuthProvider = useDutyStore((s) => s.linkOAuthProvider);
  const unlinkOAuthProvider = useDutyStore((s) => s.unlinkOAuthProvider);
  const setOrUpdateEmailPassword = useDutyStore((s) => s.setOrUpdateEmailPassword);
  const updateAccountProfileName = useDutyStore((s) => s.updateAccountProfileName);
  const switchUnit = useDutyStore((s) => s.switchUnit);
  const createUnit = useDutyStore((s) => s.createUnit);
  const joinUnit = useDutyStore((s) => s.joinUnit);
  const linkPersonInActiveUnit = useDutyStore((s) => s.linkPersonInActiveUnit);
  const loadActiveUnitMembers = useDutyStore((s) => s.loadActiveUnitMembers);
  const renameActiveUnit = useDutyStore((s) => s.renameActiveUnit);
  const regenerateActiveUnitInviteCode = useDutyStore(
    (s) => s.regenerateActiveUnitInviteCode
  );
  const updateUnitMemberRole = useDutyStore((s) => s.updateUnitMemberRole);
  const removeUnitMember = useDutyStore((s) => s.removeUnitMember);
  const leaveActiveUnit = useDutyStore((s) => s.leaveActiveUnit);
  const deleteActiveUnit = useDutyStore((s) => s.deleteActiveUnit);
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

  // Active unit editing states
  const [renamingUnit, setRenamingUnit] = useState(false);
  const [unitNameDraft, setUnitNameDraft] = useState('');

  // Create / join unit
  const [newUnitName, setNewUnitName] = useState('');
  const [newUnitSample, setNewUnitSample] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [subMode, setSubMode] = useState<'none' | 'create' | 'join'>('none');

  const isTestSandbox = authService.isTestSandbox();

  useEffect(() => {
    if (activeModal === 'accountUnits' && activeUnitId) {
      void loadActiveUnitMembers();
    }
  }, [activeModal, activeUnitId, loadActiveUnitMembers]);

  if (!authUser) return null;

  const activeUnit = units.find((u) => u.unitId === activeUnitId) || null;
  const isCurrentUnitAdmin = activeUnit?.role === 'admin';

  const handleCopyInvite = async () => {
    if (!activeUnit?.inviteCode) return;
    try {
      await navigator.clipboard.writeText(activeUnit.inviteCode);
      showToast(`Đã chép mã mời ${activeUnit.inviteCode}`, 'success');
    } catch {
      showToast(`Mã mời: ${activeUnit.inviteCode}`, 'info');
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
      title="Tài khoản & Đơn vị"
      subtitle={authUser.email || authUser.fullName}
    >
      <div className="p-4 space-y-4">
        {/* 1. Account & Identity Linking */}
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

                  {/* Inline Email + Password attach/update */}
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

                  {/* Inline Sandbox OAuth Link email picker */}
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

        {/* 2. Current Unit Info, Person Link & Member Management */}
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
                    placeholder="Tên đơn vị..."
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
                      title="Đổi tên đơn vị"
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
                {activeUnit.isOwner
                  ? 'Chủ đơn vị'
                  : isCurrentUnitAdmin
                  ? 'Admin'
                  : 'Thành viên'}
              </span>
            </div>

            <div className="flex items-center justify-between bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 gap-2">
              <div className="min-w-0">
                <div className="text-[10px] font-bold text-slate-500">
                  Mã mời tham gia đơn vị
                </div>
                <div className="text-xs font-black tracking-widest text-slate-900">
                  {activeUnit.inviteCode}
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {isCurrentUnitAdmin && (
                  <button
                    type="button"
                    onClick={() =>
                      openConfirm({
                        title: 'Tạo mã mời mới',
                        message:
                          'Mã mời cũ sẽ hết hiệu lực ngay lập tức. Các thành viên đã vào đơn vị vẫn giữ nguyên.',
                        confirmLabel: 'Đổi mã mới',
                        tone: 'warning',
                        onConfirm: () => void regenerateActiveUnitInviteCode(),
                      })
                    }
                    title="Đổi mã mời mới"
                    className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 hover:bg-slate-100"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleCopyInvite}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-100"
                >
                  <Copy className="w-3.5 h-3.5 text-[#10B981]" />
                  <span>Chép mã</span>
                </button>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1 flex items-center gap-1">
                <UserCheck className="w-3.5 h-3.5 text-[#10B981]" />
                <span>Gắn tên quân số của bạn trong đơn vị này:</span>
              </label>
              <select
                value={activeUnit.linkedPersonName || ''}
                onChange={(e) => void linkPersonInActiveUnit(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 outline-none focus:ring-2 focus:ring-[#10B981]"
              >
                <option value="">— Chưa gắn tên —</option>
                {personnel.map((p) => (
                  <option key={p.name} value={p.name}>
                    {p.name}
                    {p.fullName && p.fullName !== p.name ? ` (${p.fullName})` : ''}
                  </option>
                ))}
              </select>
            </div>

            {/* Unit Members List */}
            {unitMembers.length > 0 && (
              <div className="pt-2 border-t border-slate-100 space-y-2">
                <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-slate-700">
                  <Users className="w-3.5 h-3.5 text-[#FF1744]" />
                  <span>Thành viên đơn vị ({unitMembers.length})</span>
                </div>
                <div className="space-y-1.5 max-h-48 overflow-y-auto pr-0.5">
                  {unitMembers.map((m) => {
                    const isSelf = m.userId === authUser.id;
                    return (
                      <div
                        key={m.userId}
                        className="flex items-center justify-between gap-2 bg-slate-50 border border-slate-200/80 rounded-xl px-2.5 py-2"
                      >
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
                            {m.linkedPersonName
                              ? `Quân số: ${m.linkedPersonName}`
                              : m.email || 'Chưa gắn quân số'}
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
                                title={
                                  m.role === 'admin' ? 'Hạ xuống Thành viên' : 'Cấp quyền Admin'
                                }
                                className={`px-2 py-1 rounded-lg text-[10px] font-extrabold ${
                                  m.role === 'admin'
                                    ? 'bg-[#FF1744]/10 text-[#FF1744]'
                                    : 'bg-white border border-slate-200 text-slate-600'
                                }`}
                              >
                                {m.role === 'admin' ? 'Admin' : 'Thành viên'}
                              </button>
                              {!isSelf && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    openConfirm({
                                      title: 'Mời thành viên ra khỏi đơn vị',
                                      message: `Xóa ${m.displayName} khỏi đơn vị "${activeUnit.unitName}"?`,
                                      confirmLabel: 'Xóa',
                                      tone: 'danger',
                                      onConfirm: () => void removeUnitMember(m.userId),
                                    })
                                  }
                                  title="Xóa khỏi đơn vị"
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
                                ? 'Chủ ĐV'
                                : m.role === 'admin'
                                ? 'Admin'
                                : 'Thành viên'}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Leave or Delete active unit */}
            <div className="pt-1 flex justify-end">
              {activeUnit.isOwner ? (
                <button
                  type="button"
                  onClick={() =>
                    openConfirm({
                      title: `Xóa đơn vị "${activeUnit.unitName}"`,
                      message:
                        'Toàn bộ lịch gác, quân số và thành viên của đơn vị này sẽ bị xóa vĩnh viễn!',
                      confirmLabel: 'Xóa vĩnh viễn',
                      tone: 'danger',
                      onConfirm: () => void deleteActiveUnit(),
                    })
                  }
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600 hover:underline"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Xóa đơn vị này</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    openConfirm({
                      title: `Rời đơn vị "${activeUnit.unitName}"`,
                      message:
                        'Bạn sẽ không còn xem được lịch của đơn vị này trừ khi nhập mã mời lại.',
                      confirmLabel: 'Rời đơn vị',
                      tone: 'warning',
                      onConfirm: () => void leaveActiveUnit(),
                    })
                  }
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 hover:underline"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Rời khỏi đơn vị</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* 3. Unit Switcher & Add/Join */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold text-slate-800">
              Đơn vị của bạn ({units.length})
            </span>
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => setSubMode(subMode === 'create' ? 'none' : 'create')}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#FF1744]/10 text-[#FF1744] text-[10px] font-extrabold"
              >
                <Plus className="w-3 h-3" />
                Tạo mới
              </button>
              <button
                type="button"
                onClick={() => setSubMode(subMode === 'join' ? 'none' : 'join')}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-[10px] font-extrabold"
              >
                <KeyRound className="w-3 h-3" />
                Nhập mã mời
              </button>
            </div>
          </div>

          {subMode === 'create' && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 space-y-2">
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Tên đơn vị mới..."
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
                      setSubMode('none');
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

          {subMode === 'join' && (
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Mã mời (vd: GAC-XXXX)"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs font-extrabold uppercase outline-none"
              />
              <button
                type="button"
                onClick={async () => {
                  if (!joinCode.trim()) return;
                  const ok = await joinUnit(joinCode);
                  if (ok) {
                    setJoinCode('');
                    setSubMode('none');
                  }
                }}
                className="px-3 py-2 rounded-xl bg-[#10B981] text-white text-xs font-bold"
              >
                Vào
              </button>
            </div>
          )}

          <div className="space-y-1.5">
            {units.map((u) => {
              const isAct = u.unitId === activeUnitId;
              return (
                <button
                  key={u.unitId}
                  type="button"
                  onClick={() => {
                    if (!isAct) void switchUnit(u.unitId);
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
                      : u.isOwner
                      ? 'Chủ ĐV'
                      : u.role === 'admin'
                      ? 'Admin'
                      : 'Thành viên'}
                  </span>
                </button>
              );
            })}
          </div>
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
