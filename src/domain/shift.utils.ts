import { SHIFTS } from '../data/constants';
import { MonthSheet, Person, ShiftCell, ShiftId, ShiftMeta } from '../types/duty.types';

export function mkShiftCell(assigned: string, actual: string | null = null): ShiftCell {
  const cleanAssigned = assigned || '';
  const cleanActual = actual !== null ? actual : cleanAssigned;
  return { assigned: cleanAssigned, actual: cleanActual };
}

export function getPersonName(cell?: ShiftCell | null): string {
  if (!cell) return '';
  return cell.actual || cell.assigned || '';
}

export function isSwappedCell(cell?: ShiftCell | null): boolean {
  if (!cell) return false;
  return Boolean(cell.actual && cell.assigned && cell.actual !== cell.assigned);
}

export function isEarlyShift(shiftIdx: number): boolean {
  return SHIFTS[shiftIdx]?.period === 'early';
}

export function isLateShift(shiftIdx: number): boolean {
  return SHIFTS[shiftIdx]?.period === 'late';
}

/**
 * Chuẩn hóa nhãn ca gác về 6 khung giờ chuẩn:
 * - 17.45-20.00 / 17.45->20 / 17h45-20h00 -> 18-20
 * - 04.00-05.45 / 04.00->05.45 -> 04-06
 */
export function normalizeShiftLabel(raw: string): ShiftId | string {
  const cleaned = raw.trim().replace(/\s+/g, '').replace(/[hH]/g, '.');
  if (/^17\.45[-–>]20(\.00)?$/.test(cleaned) || cleaned === '18.00-20.00') {
    return '18-20';
  }
  if (/^20(\.00)?[-–>]22(\.00)?$/.test(cleaned)) {
    return '20-22';
  }
  if (/^22(\.00)?[-–>]24(\.00)?$/.test(cleaned)) {
    return '22-24';
  }
  if (/^00(\.00)?[-–>]02(\.00)?$/.test(cleaned)) {
    return '00-02';
  }
  if (/^02(\.00)?[-–>]04(\.00)?$/.test(cleaned)) {
    return '02-04';
  }
  if (/^04(\.00)?[-–>]05\.45$/.test(cleaned) || cleaned === '04.00-06.00') {
    return '04-06';
  }
  return raw.trim();
}

/**
 * Lấy danh sách quân số tham gia gác trong tháng đó:
 * - Ưu tiên `sheet.participants` nếu đã cấu hình.
 * - Nếu chưa có, lấy các quân số thực tế đang có tên trong lịch của tháng đó.
 * - Nếu tháng trống hoàn toàn, lấy quân số đang hoạt động (`active`).
 */
export function getMonthSelectableNames(
  sheet: MonthSheet | undefined,
  personnel: Person[]
): string[] {
  if (sheet?.participants && sheet.participants.length > 0) {
    return Array.from(new Set(sheet.participants)).sort((a, b) =>
      a.localeCompare(b, 'vi')
    );
  }
  const inSheet = new Set<string>();
  sheet?.days.forEach((d) => {
    d.shifts.forEach((c) => {
      if (c.locked) return;
      if (c.actual) inSheet.add(c.actual);
      if (c.assigned) inSheet.add(c.assigned);
    });
  });
  if (inSheet.size > 0) {
    return Array.from(inSheet).sort((a, b) => a.localeCompare(b, 'vi'));
  }
  return personnel
    .filter((p) => p.active)
    .map((p) => p.name)
    .sort((a, b) => a.localeCompare(b, 'vi'));
}

const SHIFT_COLORS = [
  '#3b82f6',
  '#0ea5e9',
  '#06b6d4',
  '#6366f1',
  '#8b5cf6',
  '#f59e0b',
  '#10b981',
  '#ec4899',
];

function formatCompactTime(totalMinutes: number): string {
  const mod = ((totalMinutes % 1440) + 1440) % 1440;
  const hh = String(Math.floor(mod / 60)).padStart(2, '0');
  const mm = mod % 60;
  return mm === 0 ? hh : `${hh}.${String(mm).padStart(2, '0')}`;
}

/**
 * Tạo danh sách ca gác từ giờ bắt đầu, giờ kết thúc và thời lượng mỗi ca (phút).
 */
export function generateShiftConfigs(
  startHHMM: string,
  endHHMM: string,
  shiftMinutes: number
): ShiftMeta[] {
  const [sh, sm] = startHHMM.split(':').map(Number);
  const [eh, em] = endHHMM.split(':').map(Number);
  if (
    !Number.isFinite(sh) ||
    !Number.isFinite(sm) ||
    !Number.isFinite(eh) ||
    !Number.isFinite(em)
  ) {
    return SHIFTS;
  }
  const step = Math.max(30, Math.min(360, shiftMinutes || 120));
  const startTotal = sh * 60 + sm;
  let endTotal = eh * 60 + em;
  if (endTotal <= startTotal) {
    endTotal += 1440;
  }

  const result: ShiftMeta[] = [];
  let cur = startTotal;
  let idx = 0;
  while (cur < endTotal && idx < 12) {
    const next = Math.min(cur + step, endTotal);
    if (next - cur < 15) break;
    const label = `${formatCompactTime(cur)}-${formatCompactTime(next)}`;
    const hourOfDay = Math.floor((((cur % 1440) + 1440) % 1440) / 60);
    const period = hourOfDay < 12 ? 'late' : 'early';
    result.push({
      id: (SHIFTS[idx]?.id || label) as ShiftId,
      label,
      period,
      color: SHIFT_COLORS[idx % SHIFT_COLORS.length],
    });
    cur = next;
    idx++;
  }
  return result.length > 0 ? result : SHIFTS;
}

export function getSheetShifts(sheet?: MonthSheet): ShiftMeta[] {
  if (sheet?.shiftConfigs && sheet.shiftConfigs.length > 0) {
    return sheet.shiftConfigs;
  }
  return SHIFTS;
}
