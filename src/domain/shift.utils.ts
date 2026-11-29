import { SHIFTS } from '../data/constants';
import { MonthSheet, Person, ShiftCell, ShiftId } from '../types/duty.types';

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
