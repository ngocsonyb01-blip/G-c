import { create } from 'zustand';
import { DEFAULT_ADMIN_PASS } from '../data/constants';
import { PERSONNEL_SEED } from '../data/personnel.seed';
import { SCHEDULES_2026_SEED } from '../data/schedules2026.seed';
import { formatShortNameFromFull, getPersonnelLoginCodeMap } from '../domain/personnel.utils';
import {
  buildBlankDays,
  buildFairDays,
  buildRotatingDays,
  getNextMonthInfo,
  getRecentPersonnelPool,
} from '../domain/scheduler.engine';
import { formatShortVNDate } from '../domain/date.utils';
import { mkShiftCell } from '../domain/shift.utils';
import { authService } from '../services/auth.service';
import { storageService } from '../services/storage.service';
import { unitService } from '../services/unit.service';
import {
  AppNotificationItem,
  diffUserSchedule,
  diffUserSnapshot,
  loadUserNotifications,
  loadUserSeenSnapshot,
  notificationService,
  saveUserNotifications,
  saveUserSeenSnapshot,
} from '../services/notification.service';
import {
  AppState,
  AuthUserProfile,
  DaySchedule,
  MonthSheet,
  NavTabId,
  Person,
  ScheduleViewMode,
  ShiftMeta,
  SortByOption,
  ToastMessage,
  ToastType,
  UnitAccessCode,
  UnitInvitation,
  UnitMemberRecord,
  UnitMembership,
  UnitRole,
} from '../types/duty.types';

export type ActiveModalType =
  | null
  | 'monthPicker'
  | 'adminLogin'
  | 'adminMenu'
  | 'changePass'
  | 'editCell'
  | 'newSheet'
  | 'addDate'
  | 'personnel'
  | 'monthParticipants'
  | 'notifications'
  | 'changeDates'
  | 'accountUnits'
  | 'memberIdentity';

export interface EditCellTarget {
  monthId: string;
  dayIdx: number;
  shiftIdx: number;
}

export interface ConfirmDialogState {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'warning' | 'primary';
  onConfirm: () => void;
}

export interface SchedulerDraftState {
  targetMonthNum: number;
  targetYear: number;
  startDate: string;
  numDays: number;
  selectedPersonnel: string[];
  generatedDays: DaySchedule[];
  brushPerson: string | null;
}

export interface CurrentUser {
  code: string;
  name: string;
  fullName: string;
  isAdmin: boolean;
}

export type CloudSyncStatus = 'idle' | 'syncing' | 'synced' | 'offline';

interface DutyStoreState extends AppState {
  activeTab: NavTabId;
  scheduleViewMode: ScheduleViewMode;
  summarySortBy: SortByOption;
  isAdmin: boolean;
  currentUser: CurrentUser | null;
  authUser: AuthUserProfile | null;
  authLoading: boolean;
  units: UnitMembership[];
  unitMembers: UnitMemberRecord[];
  unitAccessCodes: UnitAccessCode[];
  pendingInvitations: UnitInvitation[];
  unitPendingInvitations: UnitInvitation[];
  activeUnitId: string | null;
  quickEditMode: boolean;
  lookupPerson: string;
  activeModal: ActiveModalType;
  newSheetDefaults: { year: number; monthNum?: number } | null;
  editCellTarget: EditCellTarget | null;
  toast: ToastMessage | null;
  confirmDialog: ConfirmDialogState | null;
  notifications: AppNotificationItem[];
  syncStatus: CloudSyncStatus;
  schedulerDraft: SchedulerDraftState;

  // Cloud Sync
  initCloudSync: () => () => void;
  initAuthAndUnits: () => () => void;

  // Multi-Unit & Personal/OAuth Auth
  loginWithEmail: (email: string, password: string) => Promise<boolean>;
  registerWithEmail: (
    email: string,
    password: string,
    fullName: string
  ) => Promise<boolean>;
  loginWithOAuth: (
    provider: 'google' | 'facebook',
    hintEmail?: string,
    hintName?: string
  ) => Promise<boolean>;
  loginWithAccessCode: (accessCode: string) => Promise<boolean>;
  linkOAuthProvider: (
    provider: 'google' | 'facebook',
    hintEmail?: string
  ) => Promise<boolean>;
  unlinkOAuthProvider: (provider: 'google' | 'facebook') => Promise<boolean>;
  requestPasswordReset: (email: string) => Promise<boolean>;
  setOrUpdateEmailPassword: (email: string, newPassword: string) => Promise<boolean>;
  updateAccountProfileName: (fullName: string) => Promise<boolean>;
  signOutAccount: () => Promise<void>;
  refreshGroupHub: () => Promise<void>;
  createUnit: (unitName: string, useSampleData: boolean) => Promise<boolean>;
  joinUnit: (inviteCode: string) => Promise<boolean>;
  enterUnit: (unitId: string) => Promise<void>;
  exitActiveUnit: () => void;
  switchUnit: (unitId: string) => Promise<void>;
  inviteMemberByQuery: (query: string) => Promise<boolean>;
  cancelUnitInvitation: (invitationId: string) => Promise<boolean>;
  acceptInvitation: (invitationId: string) => Promise<boolean>;
  declineInvitation: (invitationId: string) => Promise<boolean>;
  linkPersonInActiveUnit: (personName: string) => Promise<void>;
  selectGuestModeInActiveUnit: () => Promise<void>;
  adminAssignMemberPerson: (targetUserId: string, personName: string) => Promise<boolean>;
  adminCreatePersonAndAssign: (
    targetUserId: string,
    fullName: string,
    shortName: string
  ) => Promise<boolean>;
  toggleHideUnit: (unitId: string, hidden: boolean) => Promise<boolean>;
  deleteUnitById: (unitId: string) => Promise<boolean>;
  loadActiveUnitMembers: () => Promise<void>;
  loadActiveUnitPendingInvitations: () => Promise<void>;
  loadActiveUnitAccessCodes: () => Promise<void>;
  issuePersonAccessCode: (
    personName: string,
    rotate?: boolean,
    silent?: boolean
  ) => Promise<UnitAccessCode | null>;
  issueAllPersonnelAccessCodes: (silent?: boolean) => Promise<number>;
  revokePersonAccessCode: (personName: string) => Promise<boolean>;
  renameActiveUnit: (newName: string) => Promise<boolean>;
  regenerateActiveUnitInviteCode: () => Promise<boolean>;
  updateUnitMemberRole: (targetUserId: string, role: UnitRole) => Promise<boolean>;
  removeUnitMember: (targetUserId: string) => Promise<boolean>;
  deleteActiveUnit: () => Promise<boolean>;

  // Navigation & UI
  setActiveTab: (tab: NavTabId) => void;
  setActiveSheet: (sheetId: string) => void;
  setScheduleViewMode: (mode: ScheduleViewMode) => void;
  setSummarySortBy: (sortBy: SortByOption) => void;
  setLookupPerson: (name: string) => void;
  toggleQuickEditMode: () => void;
  openModal: (
    modal: ActiveModalType,
    editTarget?: EditCellTarget | null,
    defaultSheet?: { year: number; monthNum?: number } | null
  ) => void;
  closeModal: () => void;
  showToast: (message: string, type?: ToastType) => void;
  clearToast: () => void;
  openConfirm: (dialog: ConfirmDialogState) => void;
  closeConfirm: () => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  clearNotifications: () => void;

  // Auth
  submitAdminLogin: (code: string, adminSecret?: string) => boolean;
  logoutAdmin: () => void;
  submitChangePassword: (oldPass: string, newPass: string) => boolean;

  // Sheet & Schedule CRUD
  confirmCreateNewSheet: (params: {
    monthNum: number;
    year: number;
    startDate?: string;
    numDays?: number;
    selectedDates?: string[];
    shiftConfigs?: ShiftMeta[];
    mode: 'auto' | 'blank';
    selectedNames?: string[];
  }) => void;
  deleteCurrentSheet: (sheetId: string) => void;
  updateMonthParticipants: (
    sheetId: string,
    participants: string[],
    availability?: Record<string, string[]>
  ) => void;
  confirmAddDate: (sheetId: string, dateIso: string, autoFill: boolean) => void;
  updateSheetDates: (sheetId: string, nextDates: string[]) => void;
  deleteDay: (sheetId: string, dayIdx: number) => void;
  autoFillSingleDay: (sheetId: string, dayIdx: number) => void;
  autoFillCurrentSheet: (sheetId: string) => void;
  rotateCurrentSheet: (sheetId: string) => void;
  saveCellEdit: (
    sheetId: string,
    dayIdx: number,
    shiftIdx: number,
    actual: string,
    assigned: string,
    locked?: boolean
  ) => void;
  quickInlineChange: (
    sheetId: string,
    dayIdx: number,
    shiftIdx: number,
    newName: string
  ) => void;

  // Personnel CRUD
  addNewPerson: (shortName: string, fullName?: string) => boolean;
  updatePersonFullName: (shortName: string, fullName: string) => void;
  updatePersonInfo: (
    oldShortName: string,
    newFullName: string,
    newShortName: string
  ) => boolean;
  togglePersonActive: (name: string) => void;
  togglePersonExemptFriSat: (name: string) => void;
  deletePerson: (name: string) => void;
  mergePersonnel: (fromName: string, toName: string) => void;
  resetToDefaultData: () => void;

  // Backup / Restore
  getBackupJSON: () => string;
  importBackupJSON: (rawJson: string) => boolean;

  // Scheduler Workbench
  updateSchedulerMeta: (patch: Partial<Pick<SchedulerDraftState, 'targetMonthNum' | 'targetYear' | 'startDate' | 'numDays'>>) => void;
  toggleSchedulerPerson: (name: string) => void;
  selectAllSchedulerPersonnel: (selectAll: boolean) => void;
  selectRecentSchedulerPersonnel: () => void;
  setBrushPerson: (name: string | null) => void;
  paintDraftCell: (dayIdx: number, shiftIdx: number) => void;
  updateDraftCell: (dayIdx: number, shiftIdx: number, newName: string) => void;
  generateFairSchedule: () => void;
  generateRotatingSchedule: () => void;
  initBlankDraft: () => void;
  saveDraftToMonthSheet: () => void;
}

const AUTH_SESSION_KEY = 'gac_auth_session_v1';
let lastLocalPushAt = 0;

function resolveAuthByCode(
  codeInput: string,
  personnel: Person[],
  adminPass: string
): { isAdmin: boolean; currentUser: CurrentUser; lookupPerson?: string } | null {
  const clean = codeInput.trim();
  if (!clean) return null;

  if (clean === '0' || clean === adminPass) {
    const son = personnel.find(
      (p) => (p.fullName || p.name).trim().toLowerCase() === 'đoàn ngọc sơn'
    );
    return {
      isAdmin: true,
      currentUser: {
        code: '0',
        name: son?.name || 'Đoàn Ngọc Sơn',
        fullName: son?.fullName || 'Đoàn Ngọc Sơn',
        isAdmin: true,
      },
    };
  }

  const numCode = Number(clean);
  if (Number.isInteger(numCode) && numCode > 0) {
    const codeMap = getPersonnelLoginCodeMap(personnel);
    const matched = personnel.find((p) => codeMap.get(p.name) === numCode);
    if (matched) {
      const displayFull = matched.fullName || matched.name;
      return {
        isAdmin: false,
        currentUser: {
          code: String(numCode),
          name: matched.name,
          fullName: displayFull,
          isAdmin: false,
        },
        lookupPerson: matched.name,
      };
    }
  }
  return null;
}

function loadSavedAuthSession(
  personnel: Person[],
  adminPass: string
): { isAdmin: boolean; currentUser: CurrentUser; lookupPerson?: string } | null {
  try {
    const raw = localStorage.getItem(AUTH_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { code?: string };
    if (!parsed?.code) return null;
    return resolveAuthByCode(parsed.code, personnel, adminPass);
  } catch {
    return null;
  }
}

function persistAuthSession(code: string | null): void {
  try {
    if (!code) {
      localStorage.removeItem(AUTH_SESSION_KEY);
    } else {
      localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify({ code }));
    }
  } catch {
    // Ignore storage errors
  }
}

const initialAppState = storageService.loadState();
const initialNext = getNextMonthInfo(initialAppState.sheets);
const initialPool = Array.from(
  getRecentPersonnelPool(initialAppState.sheets, initialAppState.personnel)
);
const initialAuth = loadSavedAuthSession(
  initialAppState.personnel,
  initialAppState.adminPass
);

function getLocalTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getDefaultActiveSheetId(sheets: MonthSheet[]): string {
  const today = getLocalTodayISO();
  const upcoming = sheets.find((m) => m.days.some((d) => d.date >= today));
  return upcoming?.id || sheets[sheets.length - 1]?.id || 'T12_2026';
}

let unitRealtimeUnsubscribe: (() => void) | null = null;

function getNotificationKey(
  s: Pick<DutyStoreState, 'authUser' | 'activeUnitId' | 'currentUser'>
): string | null {
  if (s.authUser && s.activeUnitId) {
    return `${s.authUser.id}_${s.activeUnitId}`;
  }
  return s.currentUser?.code ?? null;
}

function buildInitialUnitState(
  useSampleData: boolean,
  ownerFullName: string
): AppState {
  if (useSampleData) {
    return storageService.parseBackupJSON(
      JSON.stringify({
        personnel: PERSONNEL_SEED,
        sheets: SCHEDULES_2026_SEED,
        adminPass: DEFAULT_ADMIN_PASS,
      })
    );
  }
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth() + 1;
  const startIso = `${y}-${String(m).padStart(2, '0')}-01`;
  const shortOwner = formatShortNameFromFull(ownerFullName) || 'Quản trị';
  return {
    personnel: [{ name: shortOwner, fullName: ownerFullName, active: true }],
    sheets: [
      {
        id: `T${String(m).padStart(2, '0')}_${y}`,
        monthNum: m,
        year: y,
        name: `Tháng ${String(m).padStart(2, '0')}/${y}`,
        shortName: `T${String(m).padStart(2, '0')}`,
        participants: [shortOwner],
        days: buildBlankDays(startIso, 5),
      },
    ],
    activeSheetId: `T${String(m).padStart(2, '0')}_${y}`,
    adminPass: DEFAULT_ADMIN_PASS,
    dec19LockedPatched: true,
  };
}

let activeRedeemInProgress = false;

function resolveRosterFullName(
  personnel: Person[],
  linkedShortName: string | undefined,
  fallbackFullName: string,
  isGuest?: boolean
): string {
  if (isGuest) {
    return fallbackFullName || 'Khách';
  }
  const target = linkedShortName?.trim();
  if (target) {
    const matched = personnel.find((p) => p.name === target);
    if (matched) {
      return matched.fullName || matched.name;
    }
  }
  return fallbackFullName;
}

function applyActiveUnitSubscription(
  unit: UnitMembership,
  authUser: AuthUserProfile,
  unitState: AppState
): void {
  if (unitRealtimeUnsubscribe) {
    unitRealtimeUnsubscribe();
    unitRealtimeUnsubscribe = null;
  }

  const notifUserKey = `${authUser.id}_${unit.unitId}`;
  const isUnitAdmin = unit.role === 'admin';
  const displayShortName = unit.isGuest
    ? 'Khách'
    : unit.linkedPersonName || formatShortNameFromFull(authUser.fullName) || authUser.fullName;
  const displayFullName = resolveRosterFullName(
    unitState.personnel,
    unit.linkedPersonName,
    authUser.fullName,
    unit.isGuest
  );

  saveUserSeenSnapshot(notifUserKey, unitState.sheets, displayShortName);
  void notificationService.init();

  const nextInfo = getNextMonthInfo(unitState.sheets);
  const nextPool = Array.from(
    getRecentPersonnelPool(unitState.sheets, unitState.personnel)
  );

  useDutyStore.setState({
    personnel: unitState.personnel,
    sheets: unitState.sheets,
    activeSheetId: getDefaultActiveSheetId(unitState.sheets),
    adminPass: unitState.adminPass || DEFAULT_ADMIN_PASS,
    dec19LockedPatched: unitState.dec19LockedPatched,
    shortNameMigrated: unitState.shortNameMigrated ?? true,
    activeUnitId: unit.unitId,
    activeTab: 'menu',
    unitMembers: [],
    unitAccessCodes: [],
    unitPendingInvitations: [],
    isAdmin: isUnitAdmin,
    quickEditMode: false,
    currentUser: {
      code: isUnitAdmin ? '0' : 'M',
      name: displayShortName,
      fullName: displayFullName,
      isAdmin: isUnitAdmin,
    },
    lookupPerson:
      unit.linkedPersonName ||
      unitState.personnel[0]?.name ||
      displayShortName,
    notifications: loadUserNotifications(notifUserKey),
    syncStatus: 'synced',
    schedulerDraft: {
      targetMonthNum: nextInfo.monthNum,
      targetYear: nextInfo.year,
      startDate: `${nextInfo.year}-${String(nextInfo.monthNum).padStart(2, '0')}-15`,
      numDays: 6,
      selectedPersonnel: nextPool,
      generatedDays: [],
      brushPerson: null,
    },
  });

  void useDutyStore.getState().loadActiveUnitMembers();
  if (isUnitAdmin) {
    void useDutyStore.getState().loadActiveUnitPendingInvitations();
    void useDutyStore.getState().loadActiveUnitAccessCodes();
  }

  const applyRemoteUnitSnapshot = (remote: AppState) => {
    const st = useDutyStore.getState();
    if (st.activeUnitId !== unit.unitId) return;
    const curUser = st.currentUser;
    const isEcho = st.isAdmin && Date.now() - lastLocalPushAt < 4000;
    if (curUser && !isEcho) {
      const diff = diffUserSchedule(st.sheets, remote.sheets, curUser.name);
      const totalChanges = diff.added.length + diff.changed.length + diff.removed.length;
      if (totalChanges > 0) {
        void notificationService
          .notifyScheduleChange(curUser.name, diff)
          .then((notif) => {
            if (!notif) return;
            const newItem: AppNotificationItem = {
              id: `n_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              title: notif.title,
              body: notif.body,
              createdAt: new Date().toISOString(),
              read: false,
            };
            const nextInbox = [newItem, ...useDutyStore.getState().notifications].slice(0, 50);
            saveUserNotifications(notifUserKey, nextInbox);
            useDutyStore.setState({ notifications: nextInbox });
            useDutyStore.getState().showToast(`${notif.title}: ${notif.body}`, 'info');
          });
      }
    }
    saveUserSeenSnapshot(notifUserKey, remote.sheets, curUser?.name || displayShortName);

    const curActive = st.activeSheetId;
    const keepCur = remote.sheets.some((m) => m.id === curActive);
    const activeUnit = st.units.find((u) => u.unitId === unit.unitId);
    const nextCurUser = st.currentUser
      ? {
          ...st.currentUser,
          fullName: resolveRosterFullName(
            remote.personnel,
            activeUnit?.linkedPersonName || st.currentUser.name,
            st.authUser?.fullName || st.currentUser.fullName,
            activeUnit?.isGuest
          ),
        }
      : st.currentUser;
    useDutyStore.setState({
      personnel: remote.personnel,
      sheets: remote.sheets,
      activeSheetId: keepCur ? curActive : getDefaultActiveSheetId(remote.sheets),
      currentUser: nextCurUser,
      syncStatus: 'synced',
    });
  };

  const unsubRt = unitService.subscribeUnitState(unit.unitId, applyRemoteUnitSnapshot);

  let lastUnitUpdatedAt: string | null = null;
  let isUnitSyncing = false;
  const refreshFromUnitCloud = () => {
    if (isUnitSyncing || useDutyStore.getState().activeUnitId !== unit.unitId) return;
    if (useDutyStore.getState().isAdmin && Date.now() - lastLocalPushAt < 4000) return;
    isUnitSyncing = true;
    void unitService
      .loadUnitState(unit.unitId)
      .then((remote) => {
        if (remote) applyRemoteUnitSnapshot(remote);
      })
      .finally(() => {
        isUnitSyncing = false;
      });
  };

  void unitService.fetchUnitUpdatedAt(unit.unitId).then((ts) => {
    if (ts) lastUnitUpdatedAt = ts;
  });

  const pollTimer = setInterval(() => {
    if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
    if (useDutyStore.getState().activeUnitId !== unit.unitId) return;
    if (useDutyStore.getState().isAdmin && Date.now() - lastLocalPushAt < 4000) return;
    void unitService.fetchUnitUpdatedAt(unit.unitId).then((ts) => {
      if (ts && ts !== lastUnitUpdatedAt) {
        lastUnitUpdatedAt = ts;
        refreshFromUnitCloud();
      }
    });
  }, 12000);

  const handleVis = () => {
    if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
      refreshFromUnitCloud();
    }
  };
  const handleFocus = () => refreshFromUnitCloud();

  const hasDom =
    typeof document !== 'undefined' &&
    typeof window !== 'undefined' &&
    typeof window.addEventListener === 'function';
  if (hasDom) {
    document.addEventListener('visibilitychange', handleVis);
    window.addEventListener('focus', handleFocus);
  }

  unitRealtimeUnsubscribe = () => {
    unsubRt();
    clearInterval(pollTimer);
    if (hasDom) {
      document.removeEventListener('visibilitychange', handleVis);
      window.removeEventListener('focus', handleFocus);
    }
  };
}

function persist(get: () => DutyStoreState, pushCloud = true) {
  const s = get();
  const snapshot: AppState = {
    personnel: s.personnel,
    sheets: s.sheets,
    activeSheetId: s.activeSheetId,
    adminPass: s.adminPass,
    dec19LockedPatched: s.dec19LockedPatched,
    shortNameMigrated: s.shortNameMigrated ?? true,
  };

  const notifKey = getNotificationKey(s);

  if (s.activeUnitId) {
    if (pushCloud && s.isAdmin) {
      lastLocalPushAt = Date.now();
      if (notifKey && s.currentUser) {
        saveUserSeenSnapshot(notifKey, s.sheets, s.currentUser.name);
      }
      useDutyStore.setState({ syncStatus: 'syncing' });
      unitService.saveUnitState(s.activeUnitId, snapshot).then((ok) => {
        useDutyStore.setState({ syncStatus: ok ? 'synced' : 'offline' });
      });
    }
    return;
  }

  storageService.saveState(snapshot);

  if (pushCloud && s.isAdmin) {
    lastLocalPushAt = Date.now();
    if (notifKey && s.currentUser) {
      saveUserSeenSnapshot(notifKey, s.sheets, s.currentUser.name);
    }
    useDutyStore.setState({ syncStatus: 'syncing' });
    storageService.pushRemoteState(snapshot).then((ok) => {
      useDutyStore.setState({ syncStatus: ok ? 'synced' : 'offline' });
    });
  }
}

let toastSeq = 1;
let toastTimer: ReturnType<typeof setTimeout> | null = null;

export const useDutyStore = create<DutyStoreState>((set, get) => ({
  ...initialAppState,
  activeSheetId: getDefaultActiveSheetId(initialAppState.sheets),
  activeTab: 'menu',
  scheduleViewMode: 'matrix',
  summarySortBy: 'rate_desc',
  isAdmin: initialAuth?.isAdmin ?? false,
  currentUser: initialAuth?.currentUser ?? null,
  authUser: null,
  authLoading: true,
  units: [],
  unitMembers: [],
  unitAccessCodes: [],
  pendingInvitations: [],
  unitPendingInvitations: [],
  activeUnitId: null,
  quickEditMode: false,
  lookupPerson:
    initialAuth?.lookupPerson || initialAppState.personnel[0]?.name || 'Quân',
  activeModal: null,
  newSheetDefaults: null,
  editCellTarget: null,
  toast: null,
  confirmDialog: null,
  notifications: initialAuth?.currentUser
    ? loadUserNotifications(initialAuth.currentUser.code)
    : [],
  syncStatus: 'idle',
  schedulerDraft: {
    targetMonthNum: initialNext.monthNum,
    targetYear: initialNext.year,
    startDate: `${initialNext.year}-${String(initialNext.monthNum).padStart(2, '0')}-15`,
    numDays: 6,
    selectedPersonnel: initialPool,
    generatedDays: [],
    brushPerson: null,
  },

  initCloudSync: () => {
    const initialUser = get().currentUser;
    if (initialUser) {
      void notificationService.init();
    }

    let lastKnownUpdatedAt: string | null = null;
    let isSyncingNow = false;

    const syncFromRemote = () => {
      if (
        get().authLoading ||
        get().authUser ||
        get().activeUnitId ||
        !get().currentUser ||
        isSyncingNow
      ) {
        return;
      }
      isSyncingNow = true;
      set({ syncStatus: 'syncing' });
      storageService
        .fetchRemoteState()
        .then((remote) => {
          if (remote) {
            const curUser = get().currentUser;
            const refreshedAuth = curUser
              ? resolveAuthByCode(curUser.code, remote.personnel, remote.adminPass)
              : null;
            const activeUser = refreshedAuth?.currentUser ?? curUser;

            if (activeUser) {
              const seenSnap = loadUserSeenSnapshot(activeUser.code);
              if (seenSnap) {
                const diff = diffUserSnapshot(seenSnap, remote.sheets, activeUser.name);
                const totalChanges =
                  diff.added.length + diff.changed.length + diff.removed.length;
                if (totalChanges > 0) {
                  void notificationService
                    .notifyScheduleChange(activeUser.name, diff)
                    .then((notif) => {
                      if (!notif) return;
                      const newItem: AppNotificationItem = {
                        id: `n_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                        title: notif.title,
                        body: notif.body,
                        createdAt: new Date().toISOString(),
                        read: false,
                      };
                      const nextInbox = [newItem, ...get().notifications].slice(0, 50);
                      saveUserNotifications(activeUser.code, nextInbox);
                      set({ notifications: nextInbox });
                      get().showToast(`${notif.title}: ${notif.body}`, 'info');
                    });
                }
              }
              saveUserSeenSnapshot(activeUser.code, remote.sheets, activeUser.name);
            }

            const currentActive = get().activeSheetId;
            const keepCurrent = remote.sheets.some((m) => m.id === currentActive);
            set({
              personnel: remote.personnel,
              sheets: remote.sheets,
              activeSheetId: keepCurrent
                ? currentActive
                : getDefaultActiveSheetId(remote.sheets),
              adminPass: remote.adminPass,
              dec19LockedPatched: remote.dec19LockedPatched,
              isAdmin: refreshedAuth?.isAdmin ?? get().isAdmin,
              currentUser: activeUser,
              syncStatus: 'synced',
            });
          } else {
            set({ syncStatus: 'offline' });
          }
        })
        .finally(() => {
          isSyncingNow = false;
        });
    };

    syncFromRemote();
    void storageService.fetchRemoteUpdatedAt().then((ts) => {
      if (ts) lastKnownUpdatedAt = ts;
    });

    // Dự phòng nếu Realtime WebSocket bị chặn hoặc bảng chưa bật publication: kiểm tra nhẹ mỗi 12 giây
    const pollTimer = setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      if (get().authLoading || get().authUser || get().activeUnitId || !get().currentUser) return;
      if (get().isAdmin && Date.now() - lastLocalPushAt < 4000) return;
      void storageService.fetchRemoteUpdatedAt().then((ts) => {
        if (ts && ts !== lastKnownUpdatedAt) {
          lastKnownUpdatedAt = ts;
          syncFromRemote();
        }
      });
    }, 12000);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncFromRemote();
      }
    };
    const handleFocus = () => syncFromRemote();
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', handleFocus);

    const unsubscribeRealtime = storageService.subscribeRemoteState((remote) => {
      if (get().authLoading || get().authUser || get().activeUnitId || !get().currentUser) return;
      const prevSheets = get().sheets;
      const curUser = get().currentUser;
      const refreshedAuth = curUser
        ? resolveAuthByCode(curUser.code, remote.personnel, remote.adminPass)
        : null;
      const activeUser = refreshedAuth?.currentUser ?? curUser;
      const isEchoFromSelf = get().isAdmin && Date.now() - lastLocalPushAt < 4000;

      if (activeUser) {
        if (!isEchoFromSelf) {
          const diff = diffUserSchedule(prevSheets, remote.sheets, activeUser.name);
          const totalChanges =
            diff.added.length + diff.changed.length + diff.removed.length;
          if (totalChanges > 0) {
            void notificationService
              .notifyScheduleChange(activeUser.name, diff)
              .then((notif) => {
                if (!notif) return;
                const newItem: AppNotificationItem = {
                  id: `n_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                  title: notif.title,
                  body: notif.body,
                  createdAt: new Date().toISOString(),
                  read: false,
                };
                const nextInbox = [newItem, ...get().notifications].slice(0, 50);
                saveUserNotifications(activeUser.code, nextInbox);
                set({ notifications: nextInbox });
                get().showToast(`${notif.title}: ${notif.body}`, 'info');
              });
          }
        }
        saveUserSeenSnapshot(activeUser.code, remote.sheets, activeUser.name);
      }

      const currentActive = get().activeSheetId;
      const keepCurrent = remote.sheets.some((m) => m.id === currentActive);
      set({
        personnel: remote.personnel,
        sheets: remote.sheets,
        activeSheetId: keepCurrent
          ? currentActive
          : getDefaultActiveSheetId(remote.sheets),
        adminPass: remote.adminPass,
        dec19LockedPatched: remote.dec19LockedPatched,
        isAdmin: refreshedAuth?.isAdmin ?? get().isAdmin,
        currentUser: activeUser,
        syncStatus: 'synced',
      });
    });

    return () => {
      clearInterval(pollTimer);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', handleFocus);
      unsubscribeRealtime();
    };
  },

  setActiveTab: (tab) => {
    set({ activeTab: tab });
  },

  setActiveSheet: (sheetId) => {
    set({ activeSheetId: sheetId });
    persist(get, false);
  },

  setScheduleViewMode: (mode) => set({ scheduleViewMode: mode }),
  setSummarySortBy: (sortBy) => set({ summarySortBy: sortBy }),
  setLookupPerson: (name) => set({ lookupPerson: name }),

  toggleQuickEditMode: () => {
    const s = get();
    if (!s.isAdmin) {
      if (s.authUser) {
        s.showToast('Chỉ Admin đơn vị mới có quyền chỉnh sửa lịch!', 'warning');
        return;
      }
      s.openModal('adminLogin');
      return;
    }
    set((st) => ({ quickEditMode: !st.quickEditMode }));
  },

  openModal: (modal, editTarget = null, defaultSheet = null) =>
    set({
      activeModal: modal,
      editCellTarget: editTarget,
      newSheetDefaults: defaultSheet,
    }),

  closeModal: () =>
    set({ activeModal: null, editCellTarget: null, newSheetDefaults: null }),

  showToast: (message, type = 'success') => {
    if (toastTimer) clearTimeout(toastTimer);
    const id = toastSeq++;
    set({ toast: { id, message, type } });
    toastTimer = setTimeout(() => {
      set((s) => (s.toast?.id === id ? { toast: null } : s));
    }, 2600);
  },

  clearToast: () => set({ toast: null }),
  openConfirm: (dialog) => set({ confirmDialog: dialog }),
  closeConfirm: () => set({ confirmDialog: null }),

  submitAdminLogin: (codeInput, adminSecret) => {
    const s = get();
    if (s.authUser) {
      s.showToast(
        'Bạn đang dùng tài khoản đa đơn vị. Quyền Admin do Chủ/Admin đơn vị cấp!',
        'warning'
      );
      return false;
    }
    const clean = codeInput.trim();
    if (!clean) {
      s.showToast('Vui lòng nhập mã số đăng nhập!', 'warning');
      return false;
    }

    if (clean === '0') {
      const expectedSecret =
        s.adminPass && s.adminPass !== 'admin123' ? s.adminPass : 'K5';
      const secretClean = (adminSecret || '').trim();
      if (!secretClean) {
        s.showToast('Vui lòng nhập mật mã bảo mật!', 'warning');
        return false;
      }
      if (secretClean !== expectedSecret) {
        s.showToast('Mật mã bảo mật không đúng!', 'error');
        return false;
      }
    }

    const resolved = resolveAuthByCode(clean, s.personnel, s.adminPass);
    if (resolved) {
      persistAuthSession(resolved.currentUser.code);
      saveUserSeenSnapshot(
        resolved.currentUser.code,
        s.sheets,
        resolved.currentUser.name
      );
      void notificationService.init();

      set({
        isAdmin: resolved.isAdmin,
        quickEditMode: false,
        currentUser: resolved.currentUser,
        lookupPerson: resolved.lookupPerson || s.lookupPerson,
        notifications: loadUserNotifications(resolved.currentUser.code),
        activeModal: null,
      });

      if (resolved.isAdmin) {
        s.showToast('Đã đăng nhập Admin (Đ/c Đoàn Ngọc Sơn • Mã 0)', 'success');
      } else {
        s.showToast(
          `Xin chào ${resolved.currentUser.fullName} (Mã ${resolved.currentUser.code})`,
          'success'
        );
      }
      if (!authService.isTestSandbox()) {
        void storageService.fetchRemoteState().then((remote) => {
          if (!remote) return;
          const cur = get();
          if (cur.authUser || cur.activeUnitId || !cur.currentUser) return;
          const keepCurrent = remote.sheets.some((m) => m.id === cur.activeSheetId);
          set({
            personnel: remote.personnel,
            sheets: remote.sheets,
            activeSheetId: keepCurrent
              ? cur.activeSheetId
              : getDefaultActiveSheetId(remote.sheets),
            adminPass: remote.adminPass,
            dec19LockedPatched: remote.dec19LockedPatched,
            syncStatus: 'synced',
          });
        });
      }
      return true;
    }

    s.showToast('Mã số không tồn tại!', 'error');
    return false;
  },

  initAuthAndUnits: () => {
    const oauthErr = authService.consumeOAuthCallbackError();
    if (oauthErr) {
      setTimeout(() => {
        get().showToast(oauthErr, 'error');
      }, 200);
    }

    let hydratedUserId: string | null = null;
    let hydrateSeq = 0;
    let receivedAuthEvent = false;

    const hydrateForProfile = async (profile: AuthUserProfile | null) => {
      if (activeRedeemInProgress) return;
      const seq = ++hydrateSeq;

      if (!profile) {
        hydratedUserId = null;
        if (unitRealtimeUnsubscribe) {
          unitRealtimeUnsubscribe();
          unitRealtimeUnsubscribe = null;
        }
        set((s) => ({
          authUser: null,
          authLoading: false,
          units: [],
          unitMembers: [],
          unitAccessCodes: [],
          pendingInvitations: [],
          unitPendingInvitations: [],
          activeUnitId: null,
          isAdmin: s.activeUnitId ? false : s.isAdmin,
          currentUser: s.activeUnitId ? null : s.currentUser,
        }));
        return;
      }

      // Nếu đang ở cùng tài khoản và đã vào nhóm gác (ví dụ TOKEN_REFRESHED / USER_UPDATED sau liên kết):
      // chỉ cập nhật profile mượt mà, không đẩy user khỏi nhóm đang xem
      const currentState = get();
      if (profile.id === hydratedUserId && currentState.activeUnitId) {
        const activeUnit = currentState.units.find(
          (u) => u.unitId === currentState.activeUnitId
        );
        const nextShortName = activeUnit?.isGuest
          ? 'Khách'
          : activeUnit?.linkedPersonName ||
            formatShortNameFromFull(profile.fullName) ||
            profile.fullName;
        const nextFullName = resolveRosterFullName(
          currentState.personnel,
          activeUnit?.linkedPersonName,
          profile.fullName,
          activeUnit?.isGuest
        );
        set({
          authUser: profile,
          authLoading: false,
          currentUser: currentState.currentUser
            ? {
                ...currentState.currentUser,
                fullName: nextFullName,
                name: nextShortName,
              }
            : currentState.currentUser,
        });
        return;
      }

      set({ authUser: profile, authLoading: true });
      const [userUnits, pending] = await Promise.all([
        unitService.listUserUnits(profile.id),
        unitService.listUserPendingInvitations({
          id: profile.id,
          email: profile.email,
          accountCode: profile.accountCode,
          linkedEmails: Object.values(profile.providerEmails || {}).filter(
            (x): x is string => Boolean(x)
          ),
        }),
      ]);
      if (seq !== hydrateSeq || activeRedeemInProgress) return;
      const latestState = get();
      if (latestState.activeUnitId && latestState.authUser?.id === profile.id) {
        hydratedUserId = profile.id;
        set({ authLoading: false });
        return;
      }

      hydratedUserId = profile.id;

      // Luôn đưa về Trang chủ chọn nhóm gác khi vừa đăng nhập
      if (unitRealtimeUnsubscribe) {
        unitRealtimeUnsubscribe();
        unitRealtimeUnsubscribe = null;
      }
      set({
        authUser: profile,
        units: userUnits,
        pendingInvitations: pending,
        unitMembers: [],
        unitAccessCodes: [],
        unitPendingInvitations: [],
        activeUnitId: null,
        isAdmin: false,
        currentUser: null,
        authLoading: false,
      });
    };

    const stopDeepLink = authService.initNativeAuthDeepLink();

    void authService.getSessionProfile().then((profile) => {
      if (!receivedAuthEvent) {
        void hydrateForProfile(profile);
      }
    });
    const stopAuthListener = authService.onAuthStateChange((profile) => {
      receivedAuthEvent = true;
      void hydrateForProfile(profile);
    });
    return () => {
      stopDeepLink();
      stopAuthListener();
    };
  },

  loginWithEmail: async (email, password) => {
    const res = await authService.signInWithEmail(email, password);
    if (!res.ok) {
      get().showToast(res.error || 'Đăng nhập thất bại!', 'error');
      return false;
    }
    get().showToast('Đăng nhập thành công!', 'success');
    return true;
  },

  registerWithEmail: async (email, password, fullName) => {
    const res = await authService.signUpWithEmail(email, password, fullName);
    if (!res.ok) {
      get().showToast(res.error || 'Đăng ký thất bại!', 'error');
      return false;
    }
    if (res.needsEmailConfirm) {
      get().showToast(
        'Đã gửi email xác nhận. Vui lòng kiểm tra hộp thư để kích hoạt tài khoản!',
        'info'
      );
      return true;
    }
    get().showToast('Tạo tài khoản thành công!', 'success');
    return true;
  },

  loginWithOAuth: async (provider, hintEmail, hintName) => {
    const res = await authService.signInWithOAuth(provider, hintEmail, hintName);
    if (!res.ok) {
      get().showToast(res.error || `Không thể đăng nhập bằng ${provider}`, 'error');
      return false;
    }
    if (!res.redirected) {
      get().showToast(
        `Đã đăng nhập bằng ${provider === 'google' ? 'Google' : 'Facebook'}`,
        'success'
      );
    }
    return true;
  },

  linkOAuthProvider: async (provider, hintEmail) => {
    const res = await authService.linkProvider(provider, hintEmail);
    if (!res.ok) {
      get().showToast(res.error || 'Không thể liên kết tài khoản', 'error');
      return false;
    }
    if (res.profile) {
      set({ authUser: res.profile });
      await unitService.promoteVerifiedMember(res.profile.id, res.profile.email);
      if (get().activeUnitId) {
        void get().loadActiveUnitMembers();
      }
      get().showToast(
        `Đã liên kết với ${provider === 'google' ? 'Google' : 'Facebook'}!`,
        'success'
      );
    }
    return true;
  },

  unlinkOAuthProvider: async (provider) => {
    const res = await authService.unlinkProvider(provider);
    if (!res.ok) {
      get().showToast(res.error || 'Không thể hủy liên kết', 'error');
      return false;
    }
    if (res.profile) {
      set({ authUser: res.profile });
      get().showToast('Đã hủy liên kết phương thức đăng nhập', 'info');
    }
    return true;
  },

  requestPasswordReset: async (email) => {
    const res = await authService.requestPasswordReset(email);
    if (!res.ok) {
      get().showToast(res.error || 'Không thể gửi yêu cầu đặt lại mật khẩu', 'error');
      return false;
    }
    get().showToast(
      authService.isTestSandbox()
        ? 'Trong Sandbox, bạn có thể đổi mật khẩu trực tiếp trong mục Tài khoản & Đơn vị.'
        : 'Đã gửi liên kết đặt lại mật khẩu qua Email. Vui lòng kiểm tra hộp thư!',
      'success'
    );
    return true;
  },

  setOrUpdateEmailPassword: async (email, newPassword) => {
    const res = await authService.setOrUpdateEmailPassword(email, newPassword);
    if (!res.ok) {
      get().showToast(res.error || 'Không thể cập nhật Email/mật khẩu', 'error');
      return false;
    }
    if (res.profile) {
      set({ authUser: res.profile });
      await unitService.promoteVerifiedMember(res.profile.id, res.profile.email);
      if (get().activeUnitId) {
        void get().loadActiveUnitMembers();
      }
    }
    get().showToast('Đã lưu đăng nhập Email & mật khẩu cho tài khoản!', 'success');
    return true;
  },

  updateAccountProfileName: async (fullName) => {
    const res = await authService.updateProfileName(fullName);
    if (!res.ok) {
      get().showToast(res.error || 'Không thể cập nhật họ tên', 'error');
      return false;
    }
    if (res.profile) {
      const st = get();
      const activeUnit = st.units.find((u) => u.unitId === st.activeUnitId);
      const nextShort =
        activeUnit?.linkedPersonName ||
        formatShortNameFromFull(res.profile.fullName) ||
        res.profile.fullName;
      const nextFull = st.activeUnitId
        ? resolveRosterFullName(
            st.personnel,
            activeUnit?.linkedPersonName,
            res.profile.fullName,
            activeUnit?.isGuest
          )
        : res.profile.fullName;
      set({
        authUser: res.profile,
        currentUser: st.currentUser
          ? { ...st.currentUser, fullName: nextFull, name: nextShort }
          : st.currentUser,
      });
    }
    get().showToast('Đã cập nhật tên hiển thị!', 'success');
    return true;
  },

  signOutAccount: async () => {
    if (unitRealtimeUnsubscribe) {
      unitRealtimeUnsubscribe();
      unitRealtimeUnsubscribe = null;
    }
    await authService.signOut();
    persistAuthSession(null);
    set({
      authUser: null,
      units: [],
      unitMembers: [],
      unitAccessCodes: [],
      pendingInvitations: [],
      unitPendingInvitations: [],
      activeUnitId: null,
      isAdmin: false,
      currentUser: null,
      quickEditMode: false,
      notifications: [],
      activeModal: null,
    });
    get().showToast('Đã đăng xuất tài khoản', 'info');
  },

  loginWithAccessCode: async (rawCode) => {
    const clean = rawCode.trim();
    if (!clean) {
      get().showToast('Vui lòng nhập mã đăng nhập!', 'error');
      return false;
    }
    if (clean === '0') {
      get().showToast(
        'Quản trị viên bắt buộc đăng nhập bằng tài khoản Google hoặc Email!',
        'error'
      );
      return false;
    }

    activeRedeemInProgress = true;
    const prevUser = get().authUser;
    let user = prevUser;
    let createdAnonSession = false;
    set({ authLoading: true });

    try {
      if (!user) {
        user = await authService.signInAnonymously();
        createdAnonSession = true;
      }
      const membership = await unitService.redeemUnitAccessCode(clean, user.id);
      const [userUnits, loadedState] = await Promise.all([
        unitService.listUserUnits(user.id),
        unitService.loadUnitState(membership.unitId),
      ]);
      const finalUnits = userUnits.some((u) => u.unitId === membership.unitId)
        ? userUnits
        : [membership, ...userUnits];
      set({
        authUser: user,
        units: finalUnits,
        pendingInvitations: [],
        authLoading: false,
      });
      const safeState =
        loadedState || buildInitialUnitState(false, user.fullName);
      applyActiveUnitSubscription(membership, user, safeState);
      set({ activeModal: null });
      get().showToast(
        `Đã đăng nhập xem lịch "${membership.unitName}" (${membership.linkedPersonName || user.fullName})`,
        'success'
      );
      return true;
    } catch (err) {
      if (createdAnonSession) {
        await authService.signOut();
        set({
          authUser: null,
          units: [],
          unitMembers: [],
          unitAccessCodes: [],
          pendingInvitations: [],
          unitPendingInvitations: [],
          activeUnitId: null,
          isAdmin: false,
          currentUser: null,
          authLoading: false,
        });
      } else {
        set({ authLoading: false });
      }
      get().showToast(
        (err as Error).message || 'Mã đăng nhập không hợp lệ!',
        'error'
      );
      return false;
    } finally {
      activeRedeemInProgress = false;
    }
  },

  refreshGroupHub: async () => {
    const profile = get().authUser;
    if (!profile) return;
    const [userUnits, pending] = await Promise.all([
      unitService.listUserUnits(profile.id),
      unitService.listUserPendingInvitations({
        id: profile.id,
        email: profile.email,
        accountCode: profile.accountCode,
        linkedEmails: Object.values(profile.providerEmails || {}).filter(
          (x): x is string => Boolean(x)
        ),
      }),
    ]);
    if (get().authUser?.id === profile.id) {
      set({ units: userUnits, pendingInvitations: pending });
    }
  },

  createUnit: async (unitName, useSampleData) => {
    const s = get();
    if (!s.authUser) return false;
    try {
      const initState = buildInitialUnitState(useSampleData, s.authUser.fullName);
      const defaultLinked = !useSampleData ? initState.personnel[0]?.name : undefined;
      const membership = await unitService.createUnit(
        s.authUser.id,
        unitName,
        initState,
        {
          displayName: s.authUser.fullName,
          email: s.authUser.email,
          accountCode: s.authUser.accountCode,
          linkedPersonName: defaultLinked,
        }
      );
      const nextUnits = [...s.units, membership];
      set({ units: nextUnits, activeModal: null });
      applyActiveUnitSubscription(membership, s.authUser, initState);
      void get().issueAllPersonnelAccessCodes(true);
      s.showToast(`Đã tạo nhóm gác "${membership.unitName}"`, 'success');
      return true;
    } catch (err) {
      s.showToast((err as Error).message || 'Không thể tạo nhóm gác', 'error');
      return false;
    }
  },

  joinUnit: async (inviteCode) => {
    const s = get();
    if (!s.authUser) return false;
    const trimmed = inviteCode.trim();
    if (/^\d{1,5}$/.test(trimmed) && trimmed !== '0') {
      try {
        const membership = await unitService.redeemUnitAccessCode(
          trimmed,
          s.authUser.id
        );
        const nextUnits = [
          ...s.units.filter((u) => u.unitId !== membership.unitId),
          membership,
        ];
        set({ units: nextUnits });
        await get().enterUnit(membership.unitId);
        s.showToast(
          `Đã vào nhóm "${membership.unitName}" (${membership.linkedPersonName || s.authUser.fullName})`,
          'success'
        );
        return true;
      } catch (err) {
        s.showToast((err as Error).message || 'Mã đăng nhập không hợp lệ', 'error');
        return false;
      }
    }
    try {
      const membership = await unitService.joinUnitByCode(s.authUser.id, inviteCode, {
        displayName: s.authUser.fullName,
        email: s.authUser.email,
        accountCode: s.authUser.accountCode,
      });
      const nextUnits = [
        ...s.units.filter((u) => u.unitId !== membership.unitId),
        membership,
      ];
      set({ units: nextUnits });
      s.showToast(`Đã tham gia nhóm "${membership.unitName}"`, 'success');
      await get().enterUnit(membership.unitId);
      return true;
    } catch (err) {
      s.showToast((err as Error).message || 'Mã nhóm không hợp lệ', 'error');
      return false;
    }
  },

  enterUnit: async (unitId) => {
    const s = get();
    if (!s.authUser) return;
    const target = s.units.find((u) => u.unitId === unitId);
    if (!target) return;
    const loadedState = await unitService.loadUnitState(unitId);
    const safeState =
      loadedState || buildInitialUnitState(false, s.authUser.fullName);
    applyActiveUnitSubscription(target, s.authUser, safeState);
    if (target.role !== 'admin' && !target.linkedPersonName && !target.isGuest) {
      set({ activeModal: 'memberIdentity' });
    } else {
      set({ activeModal: null });
    }
  },

  exitActiveUnit: () => {
    if (unitRealtimeUnsubscribe) {
      unitRealtimeUnsubscribe();
      unitRealtimeUnsubscribe = null;
    }
    set({
      activeUnitId: null,
      unitMembers: [],
      unitAccessCodes: [],
      unitPendingInvitations: [],
      isAdmin: false,
      currentUser: null,
      quickEditMode: false,
      notifications: [],
      activeModal: null,
    });
    void get().refreshGroupHub();
  },

  switchUnit: async (unitId) => {
    await get().enterUnit(unitId);
    const target = get().units.find((u) => u.unitId === unitId);
    if (target) {
      get().showToast(`Đã mở nhóm "${target.unitName}"`, 'info');
    }
  },

  inviteMemberByQuery: async (query) => {
    const s = get();
    if (!s.authUser || !s.activeUnitId || !s.isAdmin) return false;
    try {
      const inv = await unitService.inviteMember(
        s.activeUnitId,
        { userId: s.authUser.id, fullName: s.authUser.fullName },
        query
      );
      set({
        unitPendingInvitations: [inv, ...s.unitPendingInvitations],
      });
      s.showToast(
        `Đã gửi lời mời tới ${inv.targetAccountCode || inv.targetEmail}`,
        'success'
      );
      return true;
    } catch (err) {
      s.showToast((err as Error).message || 'Không thể gửi lời mời', 'error');
      return false;
    }
  },

  cancelUnitInvitation: async (invitationId) => {
    const s = get();
    if (!s.isAdmin) return false;
    const ok = await unitService.cancelInvitation(invitationId);
    if (ok) {
      set({
        unitPendingInvitations: s.unitPendingInvitations.filter(
          (i) => i.id !== invitationId
        ),
      });
      s.showToast('Đã hủy lời mời', 'info');
    }
    return ok;
  },

  acceptInvitation: async (invitationId) => {
    const s = get();
    if (!s.authUser) return false;
    try {
      const membership = await unitService.respondToInvitation(
        invitationId,
        true,
        s.authUser
      );
      if (!membership) return false;
      const nextUnits = [
        ...s.units.filter((u) => u.unitId !== membership.unitId),
        membership,
      ];
      set({
        units: nextUnits,
        pendingInvitations: s.pendingInvitations.filter(
          (i) => i.id !== invitationId
        ),
      });
      s.showToast(`Đã tham gia nhóm "${membership.unitName}"`, 'success');
      await get().enterUnit(membership.unitId);
      return true;
    } catch (err) {
      s.showToast((err as Error).message || 'Không thể tham gia nhóm', 'error');
      return false;
    }
  },

  declineInvitation: async (invitationId) => {
    const s = get();
    if (!s.authUser) return false;
    try {
      await unitService.respondToInvitation(invitationId, false, s.authUser);
      set({
        pendingInvitations: s.pendingInvitations.filter(
          (i) => i.id !== invitationId
        ),
      });
      s.showToast('Đã từ chối lời mời', 'info');
      return true;
    } catch (err) {
      s.showToast((err as Error).message || 'Không thể xử lý lời mời', 'error');
      return false;
    }
  },

  linkPersonInActiveUnit: async (personName) => {
    const s = get();
    if (!s.authUser || !s.activeUnitId) return;
    const ok = await unitService.setMyUnitIdentity(
      s.activeUnitId,
      s.authUser.id,
      personName || null,
      false
    );
    if (!ok) {
      s.showToast('Không thể cập nhật tên gắn kết', 'error');
      return;
    }
    const nextUnits = s.units.map((u) =>
      u.unitId === s.activeUnitId
        ? { ...u, linkedPersonName: personName || undefined, isGuest: false }
        : u
    );
    const activeUnit = nextUnits.find((u) => u.unitId === s.activeUnitId);
    const nextName =
      personName || formatShortNameFromFull(s.authUser.fullName) || s.authUser.fullName;
    const nextFullName = resolveRosterFullName(
      s.personnel,
      personName || undefined,
      s.authUser.fullName,
      false
    );
    const nextMembers = s.unitMembers.map((m) =>
      m.userId === s.authUser?.id
        ? { ...m, linkedPersonName: personName || undefined, isGuest: false }
        : m
    );
    set({
      units: nextUnits,
      unitMembers: nextMembers,
      activeModal: s.activeModal === 'memberIdentity' ? null : s.activeModal,
      currentUser: s.currentUser
        ? { ...s.currentUser, name: nextName, fullName: nextFullName }
        : {
            code: activeUnit?.role === 'admin' ? '0' : 'M',
            name: nextName,
            fullName: nextFullName,
            isAdmin: activeUnit?.role === 'admin',
          },
      lookupPerson: personName || s.lookupPerson,
    });
    s.showToast(
      personName
        ? `Đã chọn tên quân số "${personName}"`
        : 'Đã bỏ gắn tên quân số',
      'success'
    );
  },

  selectGuestModeInActiveUnit: async () => {
    const s = get();
    if (!s.authUser || !s.activeUnitId) return;
    const ok = await unitService.setMyUnitIdentity(
      s.activeUnitId,
      s.authUser.id,
      null,
      true
    );
    if (!ok) {
      s.showToast('Không thể chuyển sang chế độ Khách', 'error');
      return;
    }
    const nextUnits = s.units.map((u) =>
      u.unitId === s.activeUnitId
        ? { ...u, linkedPersonName: undefined, isGuest: true }
        : u
    );
    const nextMembers = s.unitMembers.map((m) =>
      m.userId === s.authUser?.id
        ? { ...m, linkedPersonName: undefined, isGuest: true }
        : m
    );
    set({
      units: nextUnits,
      unitMembers: nextMembers,
      activeModal: s.activeModal === 'memberIdentity' ? null : s.activeModal,
      currentUser: s.currentUser
        ? { ...s.currentUser, name: 'Khách' }
        : s.currentUser,
    });
    s.showToast(
      'Đã vào Chế độ Khách (chờ Quản trị viên thêm hoặc gắn tên của bạn)',
      'info'
    );
  },

  adminAssignMemberPerson: async (targetUserId, personName) => {
    const s = get();
    if (!s.authUser || !s.activeUnitId || !s.isAdmin) return false;
    const clean = personName.trim() || null;
    const ok = await unitService.adminAssignMemberPerson(
      s.activeUnitId,
      targetUserId,
      clean,
      false
    );
    if (!ok) {
      s.showToast('Không thể gắn tên quân số cho thành viên', 'error');
      return false;
    }
    const isSelf = targetUserId === s.authUser.id;
    const nextMembers = s.unitMembers.map((m) =>
      m.userId === targetUserId
        ? { ...m, linkedPersonName: clean || undefined, isGuest: false }
        : m
    );
    const nextUnits = isSelf
      ? s.units.map((u) =>
          u.unitId === s.activeUnitId
            ? { ...u, linkedPersonName: clean || undefined, isGuest: false }
            : u
        )
      : s.units;
    const nextName =
      clean || formatShortNameFromFull(s.authUser.fullName) || s.authUser.fullName;
    const nextFullName = resolveRosterFullName(
      s.personnel,
      clean || undefined,
      s.authUser.fullName,
      false
    );
    set({
      unitMembers: nextMembers,
      units: nextUnits,
      currentUser:
        isSelf && s.currentUser
          ? { ...s.currentUser, name: nextName, fullName: nextFullName }
          : s.currentUser,
      lookupPerson: isSelf && clean ? clean : s.lookupPerson,
    });
    s.showToast(
      clean ? `Đã gắn thành viên với "${clean}"` : 'Đã bỏ gắn tên thành viên',
      'success'
    );
    return true;
  },

  adminCreatePersonAndAssign: async (targetUserId, fullName, shortName) => {
    const s = get();
    if (!s.activeUnitId || !s.isAdmin) return false;
    const cleanFull = fullName.trim();
    const cleanShort =
      shortName.trim() || formatShortNameFromFull(cleanFull);
    if (!cleanShort) {
      s.showToast('Vui lòng nhập tên quân số!', 'warning');
      return false;
    }

    const exists = s.personnel.some(
      (p) => p.name.toLowerCase() === cleanShort.toLowerCase()
    );
    if (!exists) {
      const added = s.addNewPerson(cleanShort, cleanFull || cleanShort);
      if (!added) return false;
    }
    const assigned = await get().adminAssignMemberPerson(targetUserId, cleanShort);
    return assigned;
  },

  toggleHideUnit: async (unitId, hidden) => {
    const s = get();
    if (!s.authUser) return false;
    const ok = await unitService.setUnitHidden(unitId, s.authUser.id, hidden);
    if (!ok) {
      s.showToast('Không thể cập nhật trạng thái ẩn nhóm', 'error');
      return false;
    }
    set({
      units: s.units.map((u) =>
        u.unitId === unitId ? { ...u, isHidden: hidden } : u
      ),
    });
    if (hidden && s.activeUnitId === unitId) {
      get().exitActiveUnit();
    }
    get().showToast(
      hidden ? 'Đã ẩn nhóm gác khỏi trang chủ' : 'Đã hiện lại nhóm gác',
      'info'
    );
    return true;
  },

  loadActiveUnitMembers: async () => {
    const s = get();
    if (!s.activeUnitId) return;
    const members = await unitService.listUnitMembers(s.activeUnitId);
    if (get().activeUnitId === s.activeUnitId) {
      set({ unitMembers: members });
    }
  },

  loadActiveUnitPendingInvitations: async () => {
    const s = get();
    if (!s.activeUnitId || !s.isAdmin) return;
    const list = await unitService.listUnitPendingInvitations(s.activeUnitId);
    if (get().activeUnitId === s.activeUnitId) {
      set({ unitPendingInvitations: list });
    }
  },

  loadActiveUnitAccessCodes: async () => {
    const s = get();
    if (!s.activeUnitId || !s.isAdmin || !s.authUser) return;
    try {
      const codes = await unitService.listUnitAccessCodes(
        s.activeUnitId,
        s.authUser.id
      );
      if (get().activeUnitId === s.activeUnitId) {
        set({ unitAccessCodes: codes });
      }
    } catch {
      // Ignore read errors
    }
  },

  issuePersonAccessCode: async (personName, rotate = false, silent = false) => {
    const s = get();
    if (!s.activeUnitId || !s.isAdmin || !s.authUser) return null;
    try {
      const created = await unitService.issueUnitAccessCode(
        s.activeUnitId,
        personName,
        s.authUser.id,
        rotate
      );
      set((cur) => {
        const filtered = cur.unitAccessCodes.filter(
          (c) => c.personName !== created.personName
        );
        return {
          unitAccessCodes: [...filtered, created].sort((a, b) =>
            a.personName.localeCompare(b.personName, 'vi')
          ),
        };
      });
      if (rotate) {
        void get().loadActiveUnitMembers();
      }
      if (!silent) {
        get().showToast(
          rotate
            ? `Đã đổi mã đăng nhập mới cho ${created.personName}: ${created.code}`
            : `Đã cấp mã cho ${created.personName}: ${created.code}`,
          'success'
        );
      }
      return created;
    } catch (err) {
      if (!silent) {
        get().showToast(
          (err as Error).message || 'Không thể cấp mã đăng nhập',
          'error'
        );
      }
      return null;
    }
  },

  issueAllPersonnelAccessCodes: async (silent = false) => {
    const s = get();
    if (!s.activeUnitId || !s.isAdmin || !s.authUser) return 0;
    const existingSet = new Set(s.unitAccessCodes.map((c) => c.personName));
    const missing = s.personnel.filter((p) => !existingSet.has(p.name));
    if (missing.length === 0) {
      if (!silent) {
        get().showToast('Tất cả quân nhân trong danh sách đã có mã đăng nhập.', 'info');
      }
      return 0;
    }
    try {
      const createdList: UnitAccessCode[] = [];
      for (const p of missing) {
        const created = await unitService.issueUnitAccessCode(
          s.activeUnitId,
          p.name,
          s.authUser.id,
          false
        );
        createdList.push(created);
      }
      set((cur) => {
        const mergedMap = new Map(cur.unitAccessCodes.map((c) => [c.personName, c]));
        createdList.forEach((c) => mergedMap.set(c.personName, c));
        return {
          unitAccessCodes: Array.from(mergedMap.values()).sort((a, b) =>
            a.personName.localeCompare(b.personName, 'vi')
          ),
        };
      });
      if (!silent) {
        get().showToast(`Đã cấp mã đăng nhập cho ${createdList.length} quân nhân`, 'success');
      }
      return createdList.length;
    } catch (err) {
      if (!silent) {
        get().showToast(
          (err as Error).message || 'Không thể cấp mã hàng loạt',
          'error'
        );
      }
      return 0;
    }
  },

  revokePersonAccessCode: async (personName) => {
    const s = get();
    if (!s.activeUnitId || !s.isAdmin || !s.authUser) return false;
    try {
      const removed = await unitService.revokeUnitAccessCode(
        s.activeUnitId,
        personName,
        s.authUser.id
      );
      if (removed) {
        set((cur) => ({
          unitAccessCodes: cur.unitAccessCodes.filter(
            (c) => c.personName !== personName
          ),
        }));
        void get().loadActiveUnitMembers();
        get().showToast(`Đã thu hồi mã đăng nhập của ${personName}`, 'info');
      }
      return removed;
    } catch (err) {
      get().showToast(
        (err as Error).message || 'Không thể thu hồi mã đăng nhập',
        'error'
      );
      return false;
    }
  },

  renameActiveUnit: async (newName) => {
    const s = get();
    if (!s.activeUnitId || !s.isAdmin) return false;
    try {
      const updated = await unitService.renameUnit(s.activeUnitId, newName);
      set({
        units: s.units.map((u) =>
          u.unitId === s.activeUnitId ? { ...u, unitName: updated } : u
        ),
      });
      s.showToast(`Đã đổi tên nhóm thành "${updated}"`, 'success');
      return true;
    } catch (err) {
      s.showToast((err as Error).message || 'Không thể đổi tên nhóm', 'error');
      return false;
    }
  },

  regenerateActiveUnitInviteCode: async () => {
    const s = get();
    if (!s.activeUnitId || !s.isAdmin) return false;
    try {
      const newCode = await unitService.regenerateInviteCode(s.activeUnitId);
      set({
        units: s.units.map((u) =>
          u.unitId === s.activeUnitId ? { ...u, inviteCode: newCode } : u
        ),
      });
      s.showToast(`Đã tạo mã nhóm mới: ${newCode}`, 'success');
      return true;
    } catch (err) {
      s.showToast((err as Error).message || 'Không thể tạo mã nhóm mới', 'error');
      return false;
    }
  },

  updateUnitMemberRole: async (targetUserId, role) => {
    const s = get();
    if (!s.activeUnitId || !s.isAdmin || !s.authUser) return false;
    try {
      await unitService.updateMemberRole(s.activeUnitId, targetUserId, role);
      const nextMembers = s.unitMembers.map((m) =>
        m.userId === targetUserId ? { ...m, role } : m
      );
      const isSelf = targetUserId === s.authUser.id;
      set({
        unitMembers: nextMembers,
        units: isSelf
          ? s.units.map((u) =>
              u.unitId === s.activeUnitId ? { ...u, role } : u
            )
          : s.units,
        isAdmin: isSelf ? role === 'admin' : s.isAdmin,
        quickEditMode: isSelf && role !== 'admin' ? false : s.quickEditMode,
      });
      s.showToast(
        role === 'admin'
          ? 'Đã cấp quyền Quản trị viên cho thành viên'
          : 'Đã chuyển về Thành viên',
        'success'
      );
      return true;
    } catch (err) {
      s.showToast((err as Error).message || 'Không thể phân quyền', 'error');
      return false;
    }
  },

  removeUnitMember: async (targetUserId) => {
    const s = get();
    if (!s.activeUnitId || !s.isAdmin || !s.authUser) return false;
    try {
      await unitService.removeOrLeaveUnit(
        s.activeUnitId,
        targetUserId,
        s.authUser.id
      );
      set({
        unitMembers: s.unitMembers.filter((m) => m.userId !== targetUserId),
      });
      s.showToast('Đã xóa thành viên khỏi nhóm gác', 'info');
      return true;
    } catch (err) {
      s.showToast((err as Error).message || 'Không thể xóa thành viên', 'error');
      return false;
    }
  },

  deleteUnitById: async (unitId) => {
    const s = get();
    if (!s.authUser) return false;
    try {
      await unitService.deleteUnit(unitId, s.authUser.id);
      const wasActive = s.activeUnitId === unitId;
      if (wasActive && unitRealtimeUnsubscribe) {
        unitRealtimeUnsubscribe();
        unitRealtimeUnsubscribe = null;
      }
      set({
        units: s.units.filter((u) => u.unitId !== unitId),
        ...(wasActive
          ? {
              activeUnitId: null,
              unitMembers: [],
              unitAccessCodes: [],
              unitPendingInvitations: [],
              isAdmin: false,
              currentUser: null,
              quickEditMode: false,
              notifications: [],
              activeModal: null,
            }
          : {}),
      });
      s.showToast('Đã xóa hoàn toàn nhóm gác', 'info');
      return true;
    } catch (err) {
      s.showToast((err as Error).message || 'Không thể xóa nhóm gác', 'error');
      return false;
    }
  },

  deleteActiveUnit: async () => {
    const unitId = get().activeUnitId;
    if (!unitId) return false;
    return get().deleteUnitById(unitId);
  },

  logoutAdmin: () => {
    if (get().authUser) {
      void get().signOutAccount();
      return;
    }
    persistAuthSession(null);
    set({
      isAdmin: false,
      currentUser: null,
      quickEditMode: false,
      notifications: [],
      activeModal: null,
    });
    get().showToast('Đã đăng xuất', 'info');
  },

  markNotificationRead: (id) => {
    const s = get();
    const next = s.notifications.map((n) =>
      n.id === id ? { ...n, read: true } : n
    );
    const key = getNotificationKey(s);
    if (key) saveUserNotifications(key, next);
    set({ notifications: next });
  },

  markAllNotificationsRead: () => {
    const s = get();
    const next = s.notifications.map((n) => ({ ...n, read: true }));
    const key = getNotificationKey(s);
    if (key) saveUserNotifications(key, next);
    set({ notifications: next });
  },

  clearNotifications: () => {
    const s = get();
    const key = getNotificationKey(s);
    if (key) saveUserNotifications(key, []);
    set({ notifications: [] });
  },

  submitChangePassword: (oldPass, newPass) => {
    const s = get();
    if (!s.isAdmin) return false;
    if (oldPass !== s.adminPass) {
      s.showToast('Mật khẩu hiện tại không đúng!', 'error');
      return false;
    }
    if (newPass.trim().length < 4) {
      s.showToast('Mật khẩu mới tối thiểu 4 ký tự!', 'warning');
      return false;
    }
    set({ adminPass: newPass.trim(), activeModal: null });
    persist(get);
    s.showToast('Đã đổi mật khẩu Admin thành công!', 'success');
    return true;
  },

  confirmCreateNewSheet: ({
    monthNum,
    year,
    startDate,
    numDays,
    selectedDates,
    shiftConfigs,
    mode,
    selectedNames,
  }) => {
    const s = get();
    if (!s.isAdmin) return;
    const sortedDates =
      selectedDates && selectedDates.length > 0
        ? [...selectedDates].sort((a, b) => a.localeCompare(b))
        : undefined;
    if (!sortedDates && !startDate) return;

    const clampedDays = sortedDates
      ? sortedDates.length
      : Math.max(1, Math.min(31, numDays || 6));
    const effectiveStart = sortedDates ? sortedDates[0] : startDate!;
    const shiftCount = shiftConfigs && shiftConfigs.length > 0 ? shiftConfigs.length : 6;

    const pool =
      selectedNames && selectedNames.length > 0
        ? selectedNames
        : Array.from(getRecentPersonnelPool(s.sheets, s.personnel));
    if (mode === 'auto' && pool.length < shiftCount) {
      s.showToast(
        `Chọn tối thiểu ${shiftCount} người gác để tự cắt đều (${shiftCount} ca/đêm)!`,
        'warning'
      );
      return;
    }
    const days =
      mode === 'auto'
        ? buildFairDays(
            pool,
            effectiveStart,
            clampedDays,
            s.sheets,
            s.personnel,
            undefined,
            undefined,
            sortedDates,
            shiftConfigs
          )
        : buildBlankDays(effectiveStart, clampedDays, sortedDates, shiftCount);

    const baseId = `T${String(monthNum).padStart(2, '0')}_${year}`;
    let uniqueId = baseId;
    let k = 2;
    while (s.sheets.some((m) => m.id === uniqueId)) {
      uniqueId = `${baseId}_${k++}`;
    }

    const newSheet: MonthSheet = {
      id: uniqueId,
      monthNum,
      year,
      name: `Tháng ${String(monthNum).padStart(2, '0')}/${year}`,
      shortName: `T${String(monthNum).padStart(2, '0')}`,
      participants: pool,
      shiftConfigs: shiftConfigs && shiftConfigs.length > 0 ? shiftConfigs : undefined,
      days,
    };

    const nextSheets = [...s.sheets, newSheet].sort(
      (a, b) => a.year - b.year || a.monthNum - b.monthNum
    );

    set({
      sheets: nextSheets,
      activeSheetId: uniqueId,
      activeTab: 'schedule',
      quickEditMode: mode === 'blank' ? true : s.quickEditMode,
      activeModal: null,
    });
    persist(get);
    s.showToast(`Đã tạo ${newSheet.name}`, 'success');
  },

  deleteCurrentSheet: (sheetId) => {
    const s = get();
    if (!s.isAdmin || s.sheets.length <= 1) return;
    const nextSheets = s.sheets.filter((m) => m.id !== sheetId);
    const nextActiveId =
      s.activeSheetId === sheetId
        ? nextSheets[nextSheets.length - 1]?.id || ''
        : s.activeSheetId;
    set({ sheets: nextSheets, activeSheetId: nextActiveId });
    persist(get);
    s.showToast('Đã xóa sheet tháng', 'info');
  },

  updateMonthParticipants: (sheetId, participants, availability) => {
    const s = get();
    if (!s.isAdmin) return;
    const clean = Array.from(new Set(participants)).sort((a, b) =>
      a.localeCompare(b, 'vi')
    );
    const cleanAvailability: Record<string, string[]> = {};
    if (availability) {
      clean.forEach((name) => {
        if (availability[name]) {
          cleanAvailability[name] = availability[name];
        }
      });
    }
    const nextAvailability =
      Object.keys(cleanAvailability).length > 0 ? cleanAvailability : undefined;
    const nextSheets = s.sheets.map((m) =>
      m.id === sheetId
        ? { ...m, participants: clean, availability: nextAvailability }
        : m
    );
    set({ sheets: nextSheets, activeModal: null });
    persist(get);
    const target = nextSheets.find((m) => m.id === sheetId);
    s.showToast(
      `Đã cập nhật quân số ${target?.shortName || ''} (${clean.length} người)`,
      'success'
    );
  },

  confirmAddDate: (sheetId, dateIso, autoFill) => {
    const s = get();
    if (!s.isAdmin || !dateIso) return;
    const targetSheet = s.sheets.find((m) => m.id === sheetId);
    const pool =
      targetSheet?.participants && targetSheet.participants.length >= 6
        ? targetSheet.participants
        : Array.from(getRecentPersonnelPool(s.sheets, s.personnel));
    const shiftCount = targetSheet?.shiftConfigs?.length || 6;
    const shifts = autoFill
      ? buildFairDays(
          pool,
          dateIso,
          1,
          s.sheets,
          s.personnel,
          undefined,
          targetSheet?.availability,
          [dateIso],
          targetSheet?.shiftConfigs
        )[0].shifts
      : Array.from({ length: shiftCount }, () => mkShiftCell(''));

    const nextSheets = s.sheets.map((m) => {
      if (m.id !== sheetId) return m;
      const nextDays = [...m.days, { date: dateIso, shifts }].sort((a, b) =>
        a.date.localeCompare(b.date)
      );
      return { ...m, days: nextDays };
    });

    set({ sheets: nextSheets, activeModal: null });
    persist(get);
    s.showToast(`Đã thêm đêm ${formatShortVNDate(dateIso)}`, 'success');
  },

  updateSheetDates: (sheetId, nextDates) => {
    const s = get();
    if (!s.isAdmin) return;
    const target = s.sheets.find((m) => m.id === sheetId);
    if (!target) return;
    const cleanDates = Array.from(
      new Set(nextDates.map((d) => d.trim()).filter(Boolean))
    ).sort((a, b) => a.localeCompare(b));
    if (cleanDates.length === 0) {
      s.showToast('Hãy chọn ít nhất 1 ngày gác trên lịch!', 'warning');
      return;
    }

    const oldByDate = new Map(target.days.map((d) => [d.date, d]));
    const keptSet = new Set(cleanDates.filter((d) => oldByDate.has(d)));
    const removedDays = target.days.filter((d) => !keptSet.has(d.date));
    const addedDates = cleanDates.filter((d) => !oldByDate.has(d));

    const dateMap = new Map<string, string>();
    keptSet.forEach((d) => dateMap.set(d, d));

    const shiftCount = target.shiftConfigs?.length || 6;
    const nextDaysMap = new Map<string, DaySchedule>();
    keptSet.forEach((d) => nextDaysMap.set(d, oldByDate.get(d)!));

    addedDates.forEach((newIso, idx) => {
      const donor = removedDays[idx];
      if (donor) {
        dateMap.set(donor.date, newIso);
        nextDaysMap.set(newIso, { ...donor, date: newIso });
      } else {
        nextDaysMap.set(newIso, {
          date: newIso,
          shifts: Array.from({ length: shiftCount }, () => mkShiftCell('')),
        });
      }
    });

    const remappedDays = cleanDates.map((d) => nextDaysMap.get(d)!);

    const nextSheets = s.sheets.map((m) => {
      if (m.id !== sheetId) return m;
      let nextAvail = m.availability;
      if (m.availability) {
        nextAvail = {};
        Object.entries(m.availability).forEach(([person, dates]) => {
          const mapped = dates
            .map((oldIso) => dateMap.get(oldIso))
            .filter((d): d is string => Boolean(d))
            .sort((a, b) => a.localeCompare(b));
          if (mapped.length > 0 && mapped.length < remappedDays.length) {
            nextAvail![person] = mapped;
          }
        });
        if (Object.keys(nextAvail).length === 0) {
          nextAvail = undefined;
        }
      }
      return { ...m, days: remappedDays, availability: nextAvail };
    });

    set({ sheets: nextSheets, activeModal: null });
    persist(get);
    s.showToast(
      `Đã cập nhật ${remappedDays.length} ngày gác cho ${target.name}`,
      'success'
    );
  },

  deleteDay: (sheetId, dayIdx) => {
    const s = get();
    if (!s.isAdmin) return;
    const nextSheets = s.sheets.map((m) => {
      if (m.id !== sheetId) return m;
      const nextDays = m.days.filter((_, idx) => idx !== dayIdx);
      return { ...m, days: nextDays };
    });
    set({ sheets: nextSheets });
    persist(get);
    s.showToast('Đã xóa đêm gác', 'info');
  },

  autoFillSingleDay: (sheetId, dayIdx) => {
    const s = get();
    if (!s.isAdmin) return;
    const mIdx = s.sheets.findIndex((m) => m.id === sheetId);
    if (mIdx < 0) return;
    const sheet = s.sheets[mIdx];
    const targetDay = sheet.days[dayIdx];
    if (!targetDay) return;

    const pool =
      sheet.participants && sheet.participants.length >= 6
        ? sheet.participants
        : Array.from(getRecentPersonnelPool(s.sheets, s.personnel));
    const generated = buildFairDays(
      pool,
      targetDay.date,
      1,
      s.sheets.slice(0, mIdx),
      s.personnel,
      [targetDay],
      sheet.availability,
      [targetDay.date],
      sheet.shiftConfigs
    );

    const nextSheets = s.sheets.map((m) => {
      if (m.id !== sheetId) return m;
      const nextDays = m.days.map((d, idx) =>
        idx === dayIdx ? { ...d, shifts: generated[0].shifts } : d
      );
      return { ...m, days: nextDays };
    });

    set({ sheets: nextSheets });
    persist(get);
    s.showToast(`Đã tự cắt lại đêm ${formatShortVNDate(targetDay.date)}`, 'success');
  },

  autoFillCurrentSheet: (sheetId) => {
    const s = get();
    if (!s.isAdmin) return;
    const mIdx = s.sheets.findIndex((m) => m.id === sheetId);
    if (mIdx < 0) return;
    const sheet = s.sheets[mIdx];
    if (!sheet.days.length) return;

    const pool =
      sheet.participants && sheet.participants.length >= 6
        ? sheet.participants
        : Array.from(getRecentPersonnelPool(s.sheets, s.personnel));
    const gen = buildFairDays(
      pool,
      sheet.days[0].date,
      sheet.days.length,
      s.sheets.slice(0, mIdx),
      s.personnel,
      sheet.days,
      sheet.availability,
      sheet.days.map((d) => d.date),
      sheet.shiftConfigs
    );

    const nextSheets = s.sheets.map((m) => {
      if (m.id !== sheetId) return m;
      const nextDays = m.days.map((d, idx) => ({
        ...d,
        shifts: gen[idx] ? gen[idx].shifts : d.shifts,
      }));
      return { ...m, days: nextDays };
    });

    set({ sheets: nextSheets });
    persist(get);
    s.showToast(`Đã tự cắt đều ${sheet.name}`, 'success');
  },

  rotateCurrentSheet: (sheetId) => {
    const s = get();
    if (!s.isAdmin) return;
    const mIdx = s.sheets.findIndex((m) => m.id === sheetId);
    if (mIdx < 0) return;
    const sheet = s.sheets[mIdx];
    if (!sheet.days.length) return;

    const pool =
      sheet.participants && sheet.participants.length >= 6
        ? sheet.participants
        : Array.from(getRecentPersonnelPool(s.sheets, s.personnel));
    const gen = buildRotatingDays(
      pool,
      sheet.days[0].date,
      sheet.days.length,
      s.sheets.slice(0, mIdx),
      s.personnel,
      sheet.days,
      sheet.availability,
      sheet.days.map((d) => d.date),
      sheet.shiftConfigs
    );

    const nextSheets = s.sheets.map((m) => {
      if (m.id !== sheetId) return m;
      const nextDays = m.days.map((d, idx) => ({
        ...d,
        shifts: gen[idx] ? gen[idx].shifts : d.shifts,
      }));
      return { ...m, days: nextDays };
    });

    set({ sheets: nextSheets });
    persist(get);
    s.showToast(`Đã xếp xoay vòng ${sheet.name}`, 'success');
  },

  saveCellEdit: (sheetId, dayIdx, shiftIdx, actual, assigned, locked = false) => {
    const s = get();
    if (!s.isAdmin) return;
    const finalAssigned = locked ? '' : assigned || actual;
    const finalActual = locked ? '' : actual;
    const nextSheets = s.sheets.map((m) => {
      if (m.id !== sheetId) return m;
      const nextDays = m.days.map((d, dI) => {
        if (dI !== dayIdx) return d;
        const nextShifts = d.shifts.map((cell, sI) =>
          sI === shiftIdx
            ? locked
              ? { assigned: '', actual: '', locked: true }
              : mkShiftCell(finalAssigned, finalActual)
            : cell
        );
        return { ...d, shifts: nextShifts };
      });
      return { ...m, days: nextDays };
    });

    set({ sheets: nextSheets, activeModal: null, editCellTarget: null });
    persist(get);
    s.showToast(locked ? 'Đã khóa ca (không trực)' : 'Đã lưu ca gác', 'success');
  },

  quickInlineChange: (sheetId, dayIdx, shiftIdx, newName) => {
    const s = get();
    if (!s.isAdmin) return;
    const nextSheets = s.sheets.map((m) => {
      if (m.id !== sheetId) return m;
      const nextDays = m.days.map((d, dI) => {
        if (dI !== dayIdx) return d;
        const nextShifts = d.shifts.map((cell, sI) => {
          if (sI !== shiftIdx) return cell;
          if (cell.locked) return cell;
          return mkShiftCell(newName, newName);
        });
        return { ...d, shifts: nextShifts };
      });
      return { ...m, days: nextDays };
    });

    set({ sheets: nextSheets });
    persist(get);
  },

  addNewPerson: (rawShortName, rawFullName) => {
    const s = get();
    if (!s.isAdmin) return false;
    const name = rawShortName.trim();
    const fullName = rawFullName?.trim() || name;
    if (!name) return false;
    if (s.personnel.some((p) => p.name.toLowerCase() === name.toLowerCase())) {
      s.showToast('Tên rút gọn đã tồn tại!', 'warning');
      return false;
    }
    const nextPersonnel: Person[] = [
      ...s.personnel,
      { name, fullName, active: true },
    ].sort((a, b) => a.name.localeCompare(b.name, 'vi'));
    set({
      personnel: nextPersonnel,
      schedulerDraft: {
        ...s.schedulerDraft,
        selectedPersonnel: [...s.schedulerDraft.selectedPersonnel, name],
      },
    });
    persist(get);
    if (s.activeUnitId) {
      void get().issuePersonAccessCode(name, false, true);
    }
    s.showToast(`Đã thêm ${fullName} (${name})`, 'success');
    return true;
  },

  updatePersonFullName: (shortName, fullName) => {
    const s = get();
    if (!s.isAdmin) return;
    const trimmed = fullName.trim();
    const nextPersonnel = s.personnel.map((p) =>
      p.name === shortName ? { ...p, fullName: trimmed || shortName } : p
    );
    set({
      personnel: nextPersonnel,
      currentUser:
        s.currentUser && s.currentUser.name === shortName
          ? { ...s.currentUser, fullName: trimmed || shortName }
          : s.currentUser,
    });
    persist(get);
    s.showToast('Đã cập nhật tên', 'success');
  },

  updatePersonInfo: (oldShortName, rawNewFullName, rawNewShortName) => {
    const s = get();
    if (!s.isAdmin) return false;
    const newShort = rawNewShortName.trim();
    const newFull = rawNewFullName.trim() || newShort;
    if (!newShort) {
      s.showToast('Tên rút gọn không được để trống!', 'warning');
      return false;
    }
    if (
      newShort !== oldShortName &&
      s.personnel.some((p) => p.name.toLowerCase() === newShort.toLowerCase())
    ) {
      s.showToast(`Tên rút gọn "${newShort}" đã tồn tại!`, 'warning');
      return false;
    }

    const nextPersonnel = s.personnel
      .map((p) =>
        p.name === oldShortName
          ? { ...p, name: newShort, fullName: newFull }
          : p
      )
      .sort((a, b) => a.name.localeCompare(b.name, 'vi'));

    const nextSheets =
      newShort === oldShortName
        ? s.sheets
        : s.sheets.map((m) => {
            let nextAvailability = m.availability;
            if (m.availability && oldShortName in m.availability) {
              const updatedAvail: Record<string, string[]> = {};
              Object.entries(m.availability).forEach(([k, v]) => {
                updatedAvail[k === oldShortName ? newShort : k] = v;
              });
              nextAvailability = updatedAvail;
            }
            return {
              ...m,
              participants: m.participants
                ? Array.from(
                    new Set(
                      m.participants.map((n) => (n === oldShortName ? newShort : n))
                    )
                  )
                : undefined,
              availability: nextAvailability,
              days: m.days.map((d) => ({
                ...d,
                shifts: d.shifts.map((cell) => {
                  if (cell.locked) return { ...cell };
                  return {
                    ...cell,
                    assigned:
                      cell.assigned === oldShortName ? newShort : cell.assigned,
                    actual: cell.actual === oldShortName ? newShort : cell.actual,
                  };
                }),
              })),
            };
          });

    const nextUnits =
      newShort === oldShortName || !s.activeUnitId
        ? s.units
        : s.units.map((u) =>
            u.unitId === s.activeUnitId && u.linkedPersonName === oldShortName
              ? { ...u, linkedPersonName: newShort }
              : u
          );

    const nextMembers =
      newShort === oldShortName
        ? s.unitMembers
        : s.unitMembers.map((m) =>
            m.linkedPersonName === oldShortName
              ? { ...m, linkedPersonName: newShort }
              : m
          );

    const nextAccessCodes =
      newShort === oldShortName
        ? s.unitAccessCodes
        : s.unitAccessCodes.map((c) =>
            c.personName === oldShortName ? { ...c, personName: newShort } : c
          );

    if (newShort !== oldShortName && s.authUser && s.activeUnitId) {
      void unitService.renameUnitAccessCodePerson(
        s.activeUnitId,
        oldShortName,
        newShort,
        s.authUser.id
      );
      s.unitMembers.forEach((m) => {
        if (m.linkedPersonName === oldShortName) {
          void unitService.adminAssignMemberPerson(
            s.activeUnitId!,
            m.userId,
            newShort,
            false
          );
        }
      });
      if (
        s.units.some(
          (u) => u.unitId === s.activeUnitId && u.linkedPersonName === oldShortName
        )
      ) {
        void unitService.updateMemberLinkedPerson(
          s.activeUnitId,
          s.authUser.id,
          newShort
        );
      }
    }

    set({
      personnel: nextPersonnel,
      sheets: nextSheets,
      units: nextUnits,
      unitMembers: nextMembers,
      unitAccessCodes: nextAccessCodes,
      lookupPerson: s.lookupPerson === oldShortName ? newShort : s.lookupPerson,
      currentUser:
        s.currentUser && s.currentUser.name === oldShortName
          ? { ...s.currentUser, name: newShort, fullName: newFull }
          : s.currentUser,
      schedulerDraft: {
        ...s.schedulerDraft,
        selectedPersonnel: s.schedulerDraft.selectedPersonnel.map((n) =>
          n === oldShortName ? newShort : n
        ),
        brushPerson:
          s.schedulerDraft.brushPerson === oldShortName
            ? newShort
            : s.schedulerDraft.brushPerson,
      },
    });
    persist(get);
    s.showToast(`Đã cập nhật ${newFull} (${newShort}) cho toàn bộ các tháng`, 'success');
    return true;
  },

  togglePersonActive: (name) => {
    const s = get();
    if (!s.isAdmin) return;
    const nextPersonnel = s.personnel.map((p) =>
      p.name === name ? { ...p, active: !p.active } : p
    );
    set({ personnel: nextPersonnel });
    persist(get);
  },

  togglePersonExemptFriSat: (name) => {
    const s = get();
    if (!s.isAdmin) return;
    const nextPersonnel = s.personnel.map((p) =>
      p.name === name ? { ...p, exemptFriSat: !p.exemptFriSat } : p
    );
    set({ personnel: nextPersonnel });
    persist(get);
  },

  deletePerson: (name) => {
    const s = get();
    if (!s.isAdmin) return;
    const nextPersonnel = s.personnel.filter((p) => p.name !== name);
    set({
      personnel: nextPersonnel,
      schedulerDraft: {
        ...s.schedulerDraft,
        selectedPersonnel: s.schedulerDraft.selectedPersonnel.filter((n) => n !== name),
        brushPerson:
          s.schedulerDraft.brushPerson === name ? null : s.schedulerDraft.brushPerson,
      },
    });
    persist(get);
    s.showToast(`Đã xóa ${name}`, 'info');
  },

  mergePersonnel: (fromName, toName) => {
    const s = get();
    if (!s.isAdmin || !fromName || !toName || fromName === toName) return;

    const nextSheets = s.sheets.map((m) => {
      let nextAvailability = m.availability;
      if (m.availability && fromName in m.availability) {
        const updatedAvail: Record<string, string[]> = {};
        Object.entries(m.availability).forEach(([k, v]) => {
          if (k === fromName) {
            if (!(toName in m.availability!)) {
              updatedAvail[toName] = v;
            }
          } else {
            updatedAvail[k] = v;
          }
        });
        nextAvailability = updatedAvail;
      }
      return {
        ...m,
        participants: m.participants
          ? Array.from(
              new Set(m.participants.map((n) => (n === fromName ? toName : n)))
            )
          : undefined,
        availability: nextAvailability,
        days: m.days.map((d) => ({
          ...d,
          shifts: d.shifts.map((cell) => {
            if (cell.locked) return { ...cell };
            return {
              ...cell,
              assigned: cell.assigned === fromName ? toName : cell.assigned,
              actual: cell.actual === fromName ? toName : cell.actual,
            };
          }),
        })),
      };
    });

    const nextPersonnel = s.personnel.filter((p) => p.name !== fromName);
    const nextUnits = s.activeUnitId
      ? s.units.map((u) =>
          u.unitId === s.activeUnitId && u.linkedPersonName === fromName
            ? { ...u, linkedPersonName: toName }
            : u
        )
      : s.units;
    const nextMembers = s.unitMembers.map((m) =>
      m.linkedPersonName === fromName ? { ...m, linkedPersonName: toName } : m
    );

    if (s.activeUnitId) {
      s.unitMembers.forEach((m) => {
        if (m.linkedPersonName === fromName) {
          void unitService.adminAssignMemberPerson(
            s.activeUnitId!,
            m.userId,
            toName,
            false
          );
        }
      });
    }

    set({
      sheets: nextSheets,
      personnel: nextPersonnel,
      units: nextUnits,
      unitMembers: nextMembers,
      lookupPerson: s.lookupPerson === fromName ? toName : s.lookupPerson,
      currentUser:
        s.currentUser && s.currentUser.name === fromName
          ? { ...s.currentUser, name: toName }
          : s.currentUser,
      schedulerDraft: {
        ...s.schedulerDraft,
        selectedPersonnel: s.schedulerDraft.selectedPersonnel.filter((n) => n !== fromName),
      },
    });
    persist(get);
    s.showToast(`Đã gộp ${fromName} → ${toName}`, 'success');
  },

  resetToDefaultData: () => {
    const s = get();
    if (!s.isAdmin) return;
    const fresh = s.activeUnitId
      ? storageService.createFreshDefaultState()
      : storageService.resetState();
    const nextInfo = getNextMonthInfo(fresh.sheets);
    const pool = Array.from(getRecentPersonnelPool(fresh.sheets, fresh.personnel));
    set({
      ...fresh,
      activeModal: null,
      quickEditMode: false,
      schedulerDraft: {
        targetMonthNum: nextInfo.monthNum,
        targetYear: nextInfo.year,
        startDate: `${nextInfo.year}-${String(nextInfo.monthNum).padStart(2, '0')}-15`,
        numDays: 6,
        selectedPersonnel: pool,
        generatedDays: [],
        brushPerson: null,
      },
    });
    if (s.activeUnitId) {
      persist(get);
    }
    s.showToast('Đã khôi phục dữ liệu gốc 12 tháng 2026', 'success');
  },

  getBackupJSON: () => {
    const s = get();
    return storageService.exportBackupJSON({
      personnel: s.personnel,
      sheets: s.sheets,
      activeSheetId: s.activeSheetId,
      adminPass: s.adminPass,
    });
  },

  importBackupJSON: (rawJson) => {
    const s = get();
    if (!s.isAdmin) {
      s.showToast('Chỉ Admin mới có quyền nhập dữ liệu!', 'warning');
      return false;
    }
    try {
      const imported = s.activeUnitId
        ? storageService.parseBackupJSON(rawJson)
        : storageService.importBackupJSON(rawJson);
      const nextInfo = getNextMonthInfo(imported.sheets);
      const pool = Array.from(
        getRecentPersonnelPool(imported.sheets, imported.personnel)
      );
      set({
        ...imported,
        activeModal: null,
        lookupPerson: imported.personnel[0]?.name || s.lookupPerson,
        schedulerDraft: {
          targetMonthNum: nextInfo.monthNum,
          targetYear: nextInfo.year,
          startDate: `${nextInfo.year}-${String(nextInfo.monthNum).padStart(2, '0')}-15`,
          numDays: 6,
          selectedPersonnel: pool,
          generatedDays: [],
          brushPerson: null,
        },
      });
      persist(get);
      s.showToast('Đã nhập & đồng bộ dữ liệu thành công!', 'success');
      return true;
    } catch {
      s.showToast('File dữ liệu không hợp lệ!', 'error');
      return false;
    }
  },

  updateSchedulerMeta: (patch) =>
    set((s) => ({ schedulerDraft: { ...s.schedulerDraft, ...patch } })),

  toggleSchedulerPerson: (name) =>
    set((s) => {
      const exists = s.schedulerDraft.selectedPersonnel.includes(name);
      const nextList = exists
        ? s.schedulerDraft.selectedPersonnel.filter((n) => n !== name)
        : [...s.schedulerDraft.selectedPersonnel, name];
      return {
        schedulerDraft: {
          ...s.schedulerDraft,
          selectedPersonnel: nextList,
          brushPerson:
            exists && s.schedulerDraft.brushPerson === name
              ? null
              : s.schedulerDraft.brushPerson,
        },
      };
    }),

  selectAllSchedulerPersonnel: (selectAll) =>
    set((s) => ({
      schedulerDraft: {
        ...s.schedulerDraft,
        selectedPersonnel: selectAll ? s.personnel.map((p) => p.name) : [],
        brushPerson: selectAll ? s.schedulerDraft.brushPerson : null,
      },
    })),

  selectRecentSchedulerPersonnel: () =>
    set((s) => ({
      schedulerDraft: {
        ...s.schedulerDraft,
        selectedPersonnel: Array.from(getRecentPersonnelPool(s.sheets, s.personnel)),
      },
    })),

  setBrushPerson: (name) =>
    set((s) => ({
      schedulerDraft: {
        ...s.schedulerDraft,
        brushPerson: s.schedulerDraft.brushPerson === name ? null : name,
      },
    })),

  paintDraftCell: (dayIdx, shiftIdx) =>
    set((s) => {
      const brush = s.schedulerDraft.brushPerson;
      if (!brush) return s;
      const nextDays = s.schedulerDraft.generatedDays.map((d, dI) => {
        if (dI !== dayIdx) return d;
        const cur = d.shifts[shiftIdx]?.assigned;
        const nextVal = cur === brush ? '' : brush;
        const nextShifts = d.shifts.map((cell, sI) =>
          sI === shiftIdx ? mkShiftCell(nextVal) : cell
        );
        return { ...d, shifts: nextShifts };
      });
      return { schedulerDraft: { ...s.schedulerDraft, generatedDays: nextDays } };
    }),

  updateDraftCell: (dayIdx, shiftIdx, newName) =>
    set((s) => {
      const nextDays = s.schedulerDraft.generatedDays.map((d, dI) => {
        if (dI !== dayIdx) return d;
        const nextShifts = d.shifts.map((cell, sI) =>
          sI === shiftIdx ? mkShiftCell(newName) : cell
        );
        return { ...d, shifts: nextShifts };
      });
      return { schedulerDraft: { ...s.schedulerDraft, generatedDays: nextDays } };
    }),

  generateFairSchedule: () => {
    const s = get();
    const { selectedPersonnel, startDate, numDays } = s.schedulerDraft;
    if (selectedPersonnel.length < 6) {
      s.showToast('Chọn tối thiểu 6 người!', 'warning');
      return;
    }
    const days = buildFairDays(
      selectedPersonnel,
      startDate,
      numDays,
      s.sheets,
      s.personnel
    );
    set({ schedulerDraft: { ...s.schedulerDraft, generatedDays: days } });
    s.showToast(`Đã tự cắt đều ${numDays} đêm`, 'success');
  },

  generateRotatingSchedule: () => {
    const s = get();
    const { selectedPersonnel, startDate, numDays } = s.schedulerDraft;
    if (selectedPersonnel.length < 6) {
      s.showToast('Chọn tối thiểu 6 người!', 'warning');
      return;
    }
    const days = buildRotatingDays(
      selectedPersonnel,
      startDate,
      numDays,
      s.sheets,
      s.personnel
    );
    set({ schedulerDraft: { ...s.schedulerDraft, generatedDays: days } });
    s.showToast(`Đã xếp xoay vòng ${numDays} đêm`, 'success');
  },

  initBlankDraft: () => {
    const s = get();
    const { startDate, numDays } = s.schedulerDraft;
    const days = buildBlankDays(startDate, numDays);
    set({ schedulerDraft: { ...s.schedulerDraft, generatedDays: days } });
  },

  saveDraftToMonthSheet: () => {
    const s = get();
    if (!s.isAdmin || !s.schedulerDraft.generatedDays.length) return;
    const { targetMonthNum, targetYear, generatedDays } = s.schedulerDraft;
    const existing = s.sheets.find(
      (m) => m.monthNum === targetMonthNum && m.year === targetYear
    );

    let nextSheets: MonthSheet[];
    let targetId: string;

    if (existing) {
      nextSheets = s.sheets.map((m) => {
        if (m.id !== existing.id) return m;
        const mergedDays = [
          ...m.days,
          ...JSON.parse(JSON.stringify(generatedDays)),
        ].sort((a, b) => a.date.localeCompare(b.date));
        return { ...m, days: mergedDays };
      });
      targetId = existing.id;
    } else {
      const baseId = `T${String(targetMonthNum).padStart(2, '0')}_${targetYear}`;
      let uniqueId = baseId;
      let k = 2;
      while (s.sheets.some((m) => m.id === uniqueId)) {
        uniqueId = `${baseId}_${k++}`;
      }
      const created: MonthSheet = {
        id: uniqueId,
        monthNum: targetMonthNum,
        year: targetYear,
        name: `Tháng ${String(targetMonthNum).padStart(2, '0')}/${targetYear}`,
        shortName: `T${String(targetMonthNum).padStart(2, '0')}`,
        participants: [...s.schedulerDraft.selectedPersonnel],
        days: JSON.parse(JSON.stringify(generatedDays)),
      };
      nextSheets = [...s.sheets, created].sort(
        (a, b) => a.year - b.year || a.monthNum - b.monthNum
      );
      targetId = uniqueId;
    }

    set({
      sheets: nextSheets,
      activeSheetId: targetId,
      activeTab: 'schedule',
      schedulerDraft: {
        ...s.schedulerDraft,
        generatedDays: [],
        brushPerson: null,
      },
    });
    persist(get);
    s.showToast(
      `Đã lưu Tháng ${String(targetMonthNum).padStart(2, '0')}/${targetYear}`,
      'success'
    );
  },
}));
