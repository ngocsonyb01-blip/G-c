import { useEffect, useLayoutEffect, useRef } from 'react';
import { AppShell } from './components/layout/AppShell';
import { AccountAndUnitsSheet } from './components/modals/AccountAndUnitsSheet';
import { AddDateSheet } from './components/modals/AddDateSheet';
import { AdminLoginSheet } from './components/modals/AdminLoginSheet';
import { AdminMenuSheet } from './components/modals/AdminMenuSheet';
import { ChangeDatesSheet } from './components/modals/ChangeDatesSheet';
import { ChangePasswordSheet } from './components/modals/ChangePasswordSheet';
import { ConfirmDialogModal } from './components/modals/ConfirmDialogModal';
import { EditCellSheet } from './components/modals/EditCellSheet';
import { MemberIdentitySheet } from './components/modals/MemberIdentitySheet';
import { MonthParticipantsSheet } from './components/modals/MonthParticipantsSheet';
import { MonthPickerSheet } from './components/modals/MonthPickerSheet';
import { NewSheetModal } from './components/modals/NewSheetModal';
import { NotificationsSheet } from './components/modals/NotificationsSheet';
import { PersonnelSheet } from './components/modals/PersonnelSheet';
import { GroupHubScreen } from './screens/GroupHubScreen';
import { LookupScreen } from './screens/LookupScreen';
import { LoginGateScreen } from './screens/LoginGateScreen';
import { MenuScreen } from './screens/MenuScreen';
import { ScheduleScreen } from './screens/ScheduleScreen';
import { StatsScreen } from './screens/StatsScreen';
import { useDutyStore } from './store/useDutyStore';

export function App() {
  const activeTab = useDutyStore((s) => s.activeTab);
  const currentUser = useDutyStore((s) => s.currentUser);
  const authUser = useDutyStore((s) => s.authUser);
  const authLoading = useDutyStore((s) => s.authLoading);
  const activeUnitId = useDutyStore((s) => s.activeUnitId);
  const activeModal = useDutyStore((s) => s.activeModal);
  const confirmDialog = useDutyStore((s) => s.confirmDialog);
  const initCloudSync = useDutyStore((s) => s.initCloudSync);
  const initAuthAndUnits = useDutyStore((s) => s.initAuthAndUnits);

  const isOverlayOpen = Boolean(activeModal) || Boolean(confirmDialog);

  const scrollPositionsRef = useRef<Record<string, number>>({});
  const isRestoringScrollRef = useRef(false);
  const isOverlayOpenRef = useRef(isOverlayOpen);
  isOverlayOpenRef.current = isOverlayOpen;

  useEffect(() => {
    const unsubCloud = initCloudSync();
    const unsubAuth = initAuthAndUnits();
    return () => {
      unsubCloud();
      unsubAuth();
    };
  }, [initCloudSync, initAuthAndUnits]);

  // Khóa cuộn trang nền khi có cửa sổ/modal đang mở (hỗ trợ cả iOS Safari & Android)
  useLayoutEffect(() => {
    if (!isOverlayOpen) return;
    const scrollY = window.scrollY;
    const htmlStyle = document.documentElement.style;
    const bodyStyle = document.body.style;

    const prevHtmlOverflow = htmlStyle.overflow;
    const prevBodyOverflow = bodyStyle.overflow;
    const prevPosition = bodyStyle.position;
    const prevTop = bodyStyle.top;
    const prevLeft = bodyStyle.left;
    const prevRight = bodyStyle.right;
    const prevWidth = bodyStyle.width;

    htmlStyle.overflow = 'hidden';
    bodyStyle.overflow = 'hidden';
    bodyStyle.position = 'fixed';
    bodyStyle.top = `-${scrollY}px`;
    bodyStyle.left = '0';
    bodyStyle.right = '0';
    bodyStyle.width = '100%';

    return () => {
      htmlStyle.overflow = prevHtmlOverflow;
      bodyStyle.overflow = prevBodyOverflow;
      bodyStyle.position = prevPosition;
      bodyStyle.top = prevTop;
      bodyStyle.left = prevLeft;
      bodyStyle.right = prevRight;
      bodyStyle.width = prevWidth;
      isRestoringScrollRef.current = true;
      window.scrollTo(0, scrollY);
      requestAnimationFrame(() => {
        isRestoringScrollRef.current = false;
      });
    };
  }, [isOverlayOpen]);

  // Ghi nhớ vị trí cuộn riêng cho từng tab
  useEffect(() => {
    const handleScroll = () => {
      if (isRestoringScrollRef.current || isOverlayOpenRef.current) return;
      scrollPositionsRef.current[activeTab] = window.scrollY;
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [activeTab]);

  // Khi đổi tab: lần đầu vào ở đầu trang (0), các lần sau khôi phục đúng vị trí đã cuộn của tab đó
  useLayoutEffect(() => {
    const savedY = scrollPositionsRef.current[activeTab] ?? 0;
    isRestoringScrollRef.current = true;
    window.scrollTo({ top: savedY, behavior: 'auto' });
    const raf = requestAnimationFrame(() => {
      window.scrollTo({ top: savedY, behavior: 'auto' });
      isRestoringScrollRef.current = false;
    });
    return () => cancelAnimationFrame(raf);
  }, [activeTab]);

  if (authLoading && !currentUser) {
    return (
      <div className="min-h-[100dvh] bg-[#E9EBEF] flex justify-center">
        <div className="w-full max-w-[540px] min-h-[100dvh] bg-[#F6F6F8] shadow-xl flex flex-col items-center justify-center p-6 text-center space-y-3">
          <div className="w-16 h-16 rounded-full overflow-hidden border-2 border-[#FF1744] shadow-md bg-black">
            <img
              src="./app-icon.jpg"
              alt="Gác"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="text-sm font-extrabold text-slate-800">
            Đang tải tài khoản...
          </div>
          <div className="w-6 h-6 border-2 border-[#FF1744] border-t-transparent rounded-full animate-spin" />
        </div>
      </div>
    );
  }

  if (!authUser && !currentUser) {
    return <LoginGateScreen />;
  }

  if (authUser && !activeUnitId) {
    return (
      <>
        <GroupHubScreen />
        <AccountAndUnitsSheet />
        <ConfirmDialogModal />
      </>
    );
  }

  return (
    <AppShell>
      {activeTab === 'menu' && <MenuScreen />}
      {activeTab === 'schedule' && <ScheduleScreen />}
      {activeTab === 'stats' && <StatsScreen />}
      {activeTab === 'lookup' && <LookupScreen />}

      {/* Bottom Sheet Modals */}
      <MonthPickerSheet />
      <AdminLoginSheet />
      <AdminMenuSheet />
      <AccountAndUnitsSheet />
      <MemberIdentitySheet />
      <ChangePasswordSheet />
      <EditCellSheet />
      <NewSheetModal />
      <AddDateSheet />
      <PersonnelSheet />
      <MonthParticipantsSheet />
      <NotificationsSheet />
      <ChangeDatesSheet />
      <ConfirmDialogModal />
    </AppShell>
  );
}

export default App;
