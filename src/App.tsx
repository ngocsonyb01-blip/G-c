import { useEffect, useLayoutEffect, useRef } from 'react';
import { AppShell } from './components/layout/AppShell';
import { AddDateSheet } from './components/modals/AddDateSheet';
import { AdminLoginSheet } from './components/modals/AdminLoginSheet';
import { AdminMenuSheet } from './components/modals/AdminMenuSheet';
import { ChangeDatesSheet } from './components/modals/ChangeDatesSheet';
import { ChangePasswordSheet } from './components/modals/ChangePasswordSheet';
import { ConfirmDialogModal } from './components/modals/ConfirmDialogModal';
import { EditCellSheet } from './components/modals/EditCellSheet';
import { MonthParticipantsSheet } from './components/modals/MonthParticipantsSheet';
import { MonthPickerSheet } from './components/modals/MonthPickerSheet';
import { NewSheetModal } from './components/modals/NewSheetModal';
import { NotificationsSheet } from './components/modals/NotificationsSheet';
import { PersonnelSheet } from './components/modals/PersonnelSheet';
import { LookupScreen } from './screens/LookupScreen';
import { LoginGateScreen } from './screens/LoginGateScreen';
import { MenuScreen } from './screens/MenuScreen';
import { ScheduleScreen } from './screens/ScheduleScreen';
import { StatsScreen } from './screens/StatsScreen';
import { useDutyStore } from './store/useDutyStore';

export function App() {
  const activeTab = useDutyStore((s) => s.activeTab);
  const currentUser = useDutyStore((s) => s.currentUser);
  const initCloudSync = useDutyStore((s) => s.initCloudSync);

  const scrollPositionsRef = useRef<Record<string, number>>({});
  const isRestoringScrollRef = useRef(false);

  useEffect(() => {
    const unsubscribe = initCloudSync();
    return unsubscribe;
  }, [initCloudSync]);

  // Ghi nhớ vị trí cuộn riêng cho từng tab
  useEffect(() => {
    const handleScroll = () => {
      if (isRestoringScrollRef.current) return;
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

  if (!currentUser) {
    return <LoginGateScreen />;
  }

  return (
    <AppShell>
      {activeTab === 'menu' && <MenuScreen />}
      {activeTab === 'schedule' && <ScheduleScreen />}
      {activeTab === 'stats' && <StatsScreen />}
      {activeTab === 'lookup' && <LookupScreen />}

      {/* 8 Bottom Sheet Modals */}
      <MonthPickerSheet />
      <AdminLoginSheet />
      <AdminMenuSheet />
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
