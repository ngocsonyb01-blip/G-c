export type ShiftId = '18-20' | '20-22' | '22-24' | '00-02' | '02-04' | '04-06';

export type ShiftPeriod = 'early' | 'late';

export interface ShiftMeta {
  id: ShiftId;
  label: string;
  period: ShiftPeriod;
  color: string;
}

export interface ShiftCell {
  /** Người được cắt gác ban đầu */
  assigned: string;
  /** Người thực tế đứng gác (nếu không đổi ca thì trùng với assigned) */
  actual: string;
  /** Ca bị khóa (không phải gác, ví dụ chỉ gác đến 00:00) */
  locked?: boolean;
}

export interface DaySchedule {
  /** ISO date: YYYY-MM-DD */
  date: string;
  /** Mảng 6 ca theo thứ tự 18-20 -> 04-06 */
  shifts: ShiftCell[];
}

export interface MonthSheet {
  id: string;
  monthNum: number;
  year: number;
  name: string;
  shortName: string;
  /** Danh sách tên rút gọn tham gia gác trong tháng (cơ sở cắt gác & tính tháng công tác) */
  participants?: string[];
  /** Ngày có mặt gác của từng người trong tháng: { [name]: YYYY-MM-DD[] }. Thiếu key = đủ mọi ngày */
  availability?: Record<string, string[]>;
  /** Cấu hình khung giờ ca riêng của tháng (nếu khác mặc định 6 ca 18-06) */
  shiftConfigs?: ShiftMeta[];
  days: DaySchedule[];
}

export interface Person {
  /** Tên rút gọn (hiển thị trên lịch gác) */
  name: string;
  /** Tên đầy đủ */
  fullName?: string;
  active: boolean;
  /** Miễn gác tối Thứ 6 & Thứ 7 (ví dụ: Sơn Tk) */
  exemptFriSat?: boolean;
}

export type FairnessLevelCode = 'high' | 'mid' | 'low' | 'none';

export interface FairnessStat {
  name: string;
  total: number;
  shifts: Record<ShiftId, number>;
  early: number;
  late: number;
  fri: number;
  sat: number;
  friSat: number;
  otherDays: number;
  monthsActive: number;
  /** Tổng số đêm đơn vị đảm nhiệm gác trong các tháng người này công tác */
  activeDays: number;
  expected: number;
  expectedRounded: number;
  avgPerMonth: number;
  diffExpected: number;
  /** Tỷ lệ (%) so với định mức tháng công tác (100% = chuẩn) */
  ratePct: number;
  /** Hệ số duy nhất chuẩn 1.00 (= ratePct / 100, có xét điểm ca khuya & T6/T7) */
  heSo: number;
  latePct: number;
  level: 'Nhiều' | 'Đều' | 'Ít' | 'Không CT';
  levelCode: FairnessLevelCode;
  byMonth: Record<string, number>;
}

export interface MonthMeta {
  totalShifts: number;
  activeCount: number;
  avg: number;
  rawAvg: number;
}

export interface StatsSummary {
  rows: FairnessStat[];
  activeRows: FairnessStat[];
  inactiveRows: FairnessStat[];
  monthMeta: Record<string, MonthMeta>;
  activeCount: number;
  totalDays: number;
  totalShifts: number;
  totalFriDays: number;
  totalSatDays: number;
  globalAvgPerMonth: number;
  maxRateRow: FairnessStat | null;
  minRateRow: FairnessStat | null;
}

export type SortByOption =
  | 'rate_desc'
  | 'rate_asc'
  | 'total_desc'
  | 'late_desc'
  | 'frisat_desc'
  | 'name_asc';

export type NavTabId = 'menu' | 'schedule' | 'stats' | 'lookup';

export type ScheduleViewMode = 'cards' | 'calendar' | 'matrix';

export type ToastType = 'success' | 'info' | 'warning' | 'error';

export interface ToastMessage {
  id: number;
  message: string;
  type: ToastType;
}

export interface AppState {
  personnel: Person[];
  sheets: MonthSheet[];
  activeSheetId: string;
  adminPass: string;
  dec19LockedPatched?: boolean;
  shortNameMigrated?: boolean;
}

export type AuthProviderId = 'email' | 'google' | 'facebook';

export interface AuthUserProfile {
  id: string;
  accountCode: string;
  email: string;
  fullName: string;
  linkedProviders: AuthProviderId[];
  providerEmails?: Partial<Record<AuthProviderId, string>>;
  avatarUrl?: string;
  isAnonymous?: boolean;
}

export type UnitRole = 'admin' | 'member';

export interface UnitMembership {
  unitId: string;
  unitName: string;
  inviteCode: string;
  role: UnitRole;
  linkedPersonName?: string;
  isOwner?: boolean;
  isGuest?: boolean;
  isHidden?: boolean;
}

export interface UnitMemberRecord {
  userId: string;
  accountCode?: string;
  email: string;
  displayName: string;
  role: UnitRole;
  linkedPersonName?: string;
  isOwner?: boolean;
  isGuest?: boolean;
  isVerifiedAccount?: boolean;
  joinedAt?: string;
}

export interface UnitInvitation {
  id: string;
  unitId: string;
  unitName: string;
  invitedByUserId: string;
  invitedByName: string;
  targetUserId?: string;
  targetEmail?: string;
  targetAccountCode?: string;
  status: 'pending' | 'accepted' | 'declined';
  createdAt: string;
}

export interface UnitAccessCode {
  id: string;
  unitId: string;
  personName: string;
  code: string;
  createdByUserId: string;
  createdAt: string;
  updatedAt: string;
}
