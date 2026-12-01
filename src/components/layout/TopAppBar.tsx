import React, { useRef } from 'react';
import { Bell, ChevronDown, LogIn, ShieldCheck } from 'lucide-react';
import { useDutyStore } from '../../store/useDutyStore';

export const TopAppBar: React.FC = () => {
  const activeTab = useDutyStore((s) => s.activeTab);
  const sheets = useDutyStore((s) => s.sheets);
  const activeSheetId = useDutyStore((s) => s.activeSheetId);
  const isAdmin = useDutyStore((s) => s.isAdmin);
  const quickEditMode = useDutyStore((s) => s.quickEditMode);
  const currentUser = useDutyStore((s) => s.currentUser);
  const notifications = useDutyStore((s) => s.notifications);
  const syncStatus = useDutyStore((s) => s.syncStatus);
  const logoutAdmin = useDutyStore((s) => s.logoutAdmin);
  const openModal = useDutyStore((s) => s.openModal);
  const toggleQuickEditMode = useDutyStore((s) => s.toggleQuickEditMode);
  const showToast = useDutyStore((s) => s.showToast);

  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const didLongPressRef = useRef(false);

  const clearLongPress = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const handleMonthPointerDown = () => {
    if (!isAdmin) return;
    didLongPressRef.current = false;
    clearLongPress();
    longPressTimerRef.current = setTimeout(() => {
      didLongPressRef.current = true;
      const nextState = !useDutyStore.getState().quickEditMode;
      toggleQuickEditMode();
      showToast(
        nextState ? 'Đã bật chế độ sửa nhanh' : 'Đã tắt chế độ sửa nhanh',
        nextState ? 'success' : 'info'
      );
    }, 500);
  };
  const openConfirm = useDutyStore((s) => s.openConfirm);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const activeSheet = sheets.find((m) => m.id === activeSheetId) || sheets[sheets.length - 1];

  const tabTitles: Record<string, string> = {
    menu: 'Trang chủ',
    schedule: activeSheet ? activeSheet.name : 'Lịch gác',
    scheduler: 'Cắt gác tự động',
    stats: 'Thống kê & Hệ số',
    lookup: 'Tra cứu cá nhân',
  };

  // Menu screen has its own full-bleed red header
  const isMenu = activeTab === 'menu';

  return (
    <header
      className={`fixed top-0 left-1/2 -translate-x-1/2 w-full max-w-[540px] z-30 safe-top transition-colors ${
        isMenu
          ? 'bg-[#FF1744] text-white'
          : 'bg-white/95 backdrop-blur-md text-[#111318] border-b border-slate-200/80 shadow-[0_2px_10px_rgba(17,19,24,0.04)]'
      }`}
    >
      <div className="px-4 py-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src="./app-icon.jpg"
            alt="Gác"
            className={`w-9 h-9 rounded-2xl object-cover shrink-0 shadow-xs ${
              isMenu ? 'ring-2 ring-white/40' : 'ring-1 ring-slate-200'
            }`}
          />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              {activeTab === 'schedule' && activeSheet ? (
                <button
                  type="button"
                  onPointerDown={handleMonthPointerDown}
                  onPointerUp={clearLongPress}
                  onPointerLeave={clearLongPress}
                  onPointerCancel={clearLongPress}
                  onContextMenu={(e) => {
                    if (isAdmin) e.preventDefault();
                  }}
                  onClick={() => {
                    if (didLongPressRef.current) {
                      didLongPressRef.current = false;
                      return;
                    }
                    openModal('monthPicker');
                  }}
                  title={
                    isAdmin
                      ? 'Bấm để chọn tháng • Nhấn giữ để bật/tắt sửa nhanh'
                      : 'Bấm để chọn tháng'
                  }
                  className={`inline-flex items-center gap-1 text-[15px] font-extrabold tracking-tight select-none transition-colors truncate ${
                    quickEditMode
                      ? 'text-[#10B981]'
                      : 'text-[#111318] hover:text-[#FF1744]'
                  }`}
                >
                  <span className="truncate">{activeSheet.name}</span>
                  {quickEditMode && (
                    <span className="px-1.5 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[9px] font-black uppercase">
                      Sửa
                    </span>
                  )}
                  <ChevronDown className="w-4 h-4 text-[#FF1744] shrink-0" />
                </button>
              ) : (
                <h1 className="text-[15px] font-extrabold tracking-tight truncate">
                  {tabTitles[activeTab] || 'Chấm Công & Cắt Gác'}
                </h1>
              )}
              <span
                title={
                  syncStatus === 'synced'
                    ? 'Đã đồng bộ Online'
                    : syncStatus === 'syncing'
                    ? 'Đang đồng bộ...'
                    : 'Chế độ Offline'
                }
                className={`w-2 h-2 rounded-full shrink-0 ${
                  syncStatus === 'synced'
                    ? isMenu
                      ? 'bg-emerald-300'
                      : 'bg-[#10B981]'
                    : syncStatus === 'syncing'
                    ? 'bg-amber-300 animate-pulse'
                    : isMenu
                    ? 'bg-white/40'
                    : 'bg-slate-300'
                }`}
              />
            </div>
            <p
              className={`text-[11px] font-medium truncate ${
                isMenu ? 'text-white/90 font-semibold' : 'text-slate-500'
              }`}
            >
              {isMenu
                ? currentUser
                  ? `Kính chào ${currentUser.fullName}`
                  : 'Kính chào đồng chí'
                : `Cổng chính • ${sheets.length} tháng`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {currentUser && (
            <button
              type="button"
              onClick={() => openModal('notifications')}
              aria-label="Thông báo lịch gác"
              className={`relative w-8 h-8 rounded-xl flex items-center justify-center transition-colors ${
                isMenu
                  ? 'bg-white/20 hover:bg-white/30 text-white border border-white/25'
                  : 'bg-slate-100 hover:bg-slate-200 text-[#111318]'
              }`}
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span
                  className={`absolute top-1 right-1 w-2.5 h-2.5 rounded-full ring-2 ${
                    isMenu
                      ? 'bg-amber-300 ring-[#FF1744]'
                      : 'bg-[#FF1744] ring-white'
                  }`}
                />
              )}
            </button>
          )}

          {isAdmin ? (
            <button
              type="button"
              onClick={() => openModal('adminMenu')}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                isMenu
                  ? 'bg-white text-[#FF1744] shadow-sm'
                  : 'bg-[#059669] text-white hover:bg-[#065F46]'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-100" />
              <span>Admin (0)</span>
            </button>
          ) : currentUser ? (
            <button
              type="button"
              onClick={() => {
                openConfirm({
                  title: 'Đăng xuất tài khoản',
                  message: `Bạn có muốn đăng xuất khỏi tài khoản ${currentUser.fullName}?`,
                  confirmLabel: 'Đăng xuất',
                  tone: 'warning',
                  onConfirm: () => logoutAdmin(),
                });
              }}
              title="Bấm để đăng xuất"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                isMenu
                  ? 'bg-white/20 hover:bg-white/30 text-white border border-white/25'
                  : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200'
              }`}
            >
              <span>
                {currentUser.name} (#{currentUser.code})
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => openModal('adminLogin')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                isMenu
                  ? 'bg-white/20 hover:bg-white/30 text-white border border-white/25'
                  : 'bg-[#10B981] hover:bg-[#059669] text-white shadow-xs'
              }`}
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Đăng nhập</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
