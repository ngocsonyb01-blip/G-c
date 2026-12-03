import React, { useState } from 'react';
import {
  Building2,
  Check,
  Copy,
  Link2,
  LogOut,
  Plus,
  Shield,
  Unlink,
  UserCheck,
} from 'lucide-react';
import { useDutyStore } from '../../store/useDutyStore';
import { AuthProviderId } from '../../types/duty.types';
import { BottomSheet } from '../common/BottomSheet';

export const AccountAndUnitsSheet: React.FC = () => {
  const activeModal = useDutyStore((s) => s.activeModal);
  const closeModal = useDutyStore((s) => s.closeModal);
  const authUser = useDutyStore((s) => s.authUser);
  const units = useDutyStore((s) => s.units);
  const activeUnitId = useDutyStore((s) => s.activeUnitId);
  const personnel = useDutyStore((s) => s.personnel);
  const linkOAuthProvider = useDutyStore((s) => s.linkOAuthProvider);
  const unlinkOAuthProvider = useDutyStore((s) => s.unlinkOAuthProvider);
  const switchUnit = useDutyStore((s) => s.switchUnit);
  const createUnit = useDutyStore((s) => s.createUnit);
  const joinUnit = useDutyStore((s) => s.joinUnit);
  const linkPersonInActiveUnit = useDutyStore((s) => s.linkPersonInActiveUnit);
  const signOutAccount = useDutyStore((s) => s.signOutAccount);
  const showToast = useDutyStore((s) => s.showToast);

  const [newUnitName, setNewUnitName] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [subMode, setSubMode] = useState<'none' | 'create' | 'join'>('none');

  if (!authUser) return null;

  const activeUnit = units.find((u) => u.unitId === activeUnitId) || units[0];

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
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm font-black text-slate-900">
                {authUser.fullName}
              </div>
              <div className="text-[11px] text-slate-500">{authUser.email}</div>
            </div>
            <span className="px-2 py-0.5 rounded-lg bg-emerald-100 text-emerald-800 text-[10px] font-extrabold">
              1 tài khoản chung
            </span>
          </div>

          <div className="pt-1 space-y-1.5">
            <div className="text-[11px] font-bold text-slate-600 flex items-center gap-1">
              <Link2 className="w-3.5 h-3.5 text-[#10B981]" />
              <span>Liên kết đăng nhập (đăng nhập cách nào cũng vào cùng dữ liệu):</span>
            </div>

            {providers.map((p) => {
              const linked = authUser.linkedProviders.includes(p.id);
              const canUnlink =
                linked && authUser.linkedProviders.length > 1 && p.id !== 'email';
              return (
                <div
                  key={p.id}
                  className="flex items-center justify-between bg-white border border-slate-200 rounded-xl px-3 py-2"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-6 h-6 rounded-lg text-[10px] font-black flex items-center justify-center ${p.colorClass}`}
                    >
                      {p.id === 'google' ? 'G' : p.id === 'facebook' ? 'f' : '@'}
                    </span>
                    <span className="text-xs font-bold text-slate-800">{p.label}</span>
                  </div>

                  {linked ? (
                    <div className="flex items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-lg">
                        <Check className="w-3 h-3" />
                        Đã liên kết
                      </span>
                      {canUnlink && (
                        <button
                          type="button"
                          onClick={() => void unlinkOAuthProvider(p.id as 'google' | 'facebook')}
                          title="Hủy liên kết"
                          className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                        >
                          <Unlink className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ) : p.id !== 'email' ? (
                    <button
                      type="button"
                      onClick={() => void linkOAuthProvider(p.id as 'google' | 'facebook')}
                      className="px-2.5 py-1 rounded-lg bg-[#FF1744]/10 hover:bg-[#FF1744]/20 text-[#FF1744] text-[11px] font-extrabold"
                    >
                      Liên kết ngay
                    </button>
                  ) : (
                    <span className="text-[10px] text-slate-400">Chưa gắn</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* 2. Current Unit Info & Person Link */}
        {activeUnit && (
          <div className="rounded-2xl border border-slate-200 bg-white p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Building2 className="w-4 h-4 text-[#FF1744] shrink-0" />
                <span className="text-xs font-extrabold text-slate-900 truncate">
                  {activeUnit.unitName}
                </span>
              </div>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-extrabold shrink-0 ${
                  activeUnit.role === 'admin'
                    ? 'bg-[#FF1744]/10 text-[#FF1744]'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                <Shield className="w-3 h-3" />
                {activeUnit.role === 'admin' ? 'Admin' : 'Thành viên'}
              </span>
            </div>

            <div className="flex items-center justify-between bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
              <div>
                <div className="text-[10px] font-bold text-slate-500">
                  Mã mời tham gia đơn vị
                </div>
                <div className="text-xs font-black tracking-widest text-slate-900">
                  {activeUnit.inviteCode}
                </div>
              </div>
              <button
                type="button"
                onClick={handleCopyInvite}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-100"
              >
                <Copy className="w-3.5 h-3.5 text-[#10B981]" />
                <span>Chép mã</span>
              </button>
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
                className="px-2 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-[10px] font-extrabold"
              >
                Nhập mã mời
              </button>
            </div>
          </div>

          {subMode === 'create' && (
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Tên đơn vị mới..."
                value={newUnitName}
                onChange={(e) => setNewUnitName(e.target.value)}
                className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold outline-none"
              />
              <button
                type="button"
                onClick={async () => {
                  if (!newUnitName.trim()) return;
                  const ok = await createUnit(newUnitName, false);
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
                    {isAct ? 'Đang mở' : u.role === 'admin' ? 'Admin' : 'Thành viên'}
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
