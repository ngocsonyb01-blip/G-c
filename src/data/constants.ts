import { ShiftMeta } from '../types/duty.types';

export const STORAGE_KEY = 'cham_cong_cat_gac_2026_v1';
export const FALLBACK_STORAGE_KEYS = ['cham_cong_cat_gac_2026_v2'];

export const DEFAULT_ADMIN_USER = 'admin';
export const DEFAULT_ADMIN_PASS = 'admin123';

export const SHIFTS: ShiftMeta[] = [
  { id: '18-20', label: '18-20', period: 'early', color: '#3b82f6' },
  { id: '20-22', label: '20-22', period: 'early', color: '#0ea5e9' },
  { id: '22-24', label: '22-24', period: 'early', color: '#06b6d4' },
  { id: '00-02', label: '00-02', period: 'late', color: '#6366f1' },
  { id: '02-04', label: '02-04', period: 'late', color: '#8b5cf6' },
  { id: '04-06', label: '04-06', period: 'late', color: '#f59e0b' },
];

/** Các hoán vị / thứ tự ưu tiên 6 khung giờ (ưu tiên xếp ca khuya trước để tối ưu công bằng) */
export const PERMS_6: number[] = [3, 4, 5, 2, 1, 0];

/** Trọng số tính Hệ số duy nhất (chuẩn 1.00) */
export const FAIRNESS_WEIGHTS = {
  /** Trọng số ca khuya (00-06) trong điểm quy đổi */
  lateWeight: 0.15,
  /** Trọng số tối T6/T7 trong điểm quy đổi */
  friSatWeight: 0.15,
  /** Trọng số ca thường */
  baseWeight: 1.0,
} as const;
