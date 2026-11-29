import { Person } from '../types/duty.types';
import { SCHEDULES_2026_SEED } from './schedules2026.seed';

/**
 * Danh sách quân số được miễn ca tối Thứ 6 & Thứ 7.
 * Theo quy tắc nghiệp vụ: "Sơn Tk" miễn tối T6/T7, bù đủ ca vào CN–T5.
 */
export const EXEMPT_FRI_SAT_NAMES = new Set<string>(['Sơn Tk']);

/**
 * Trích xuất danh sách quân số thực tế từ 12 tháng 2026 và gắn trạng thái mặc định.
 */
export function buildInitialPersonnel(): Person[] {
  const nameSet = new Set<string>();
  SCHEDULES_2026_SEED.forEach((sheet) => {
    sheet.days.forEach((day) => {
      day.shifts.forEach((cell) => {
        if (cell.assigned) nameSet.add(cell.assigned);
        if (cell.actual) nameSet.add(cell.actual);
      });
    });
  });

  // Quân số tham gia gần đây (T11, T12) mặc định active = true, còn lại vẫn giữ active = true
  // để phù hợp với hành vi tra cứu/thống kê gốc, Admin có thể bật/tắt bất kỳ lúc nào.
  return Array.from(nameSet)
    .sort((a, b) => a.localeCompare(b, 'vi'))
    .map((name) => ({
      name,
      active: true,
      exemptFriSat: EXEMPT_FRI_SAT_NAMES.has(name),
    }));
}

export const PERSONNEL_SEED: Person[] = buildInitialPersonnel();
