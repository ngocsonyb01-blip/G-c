import { Person } from '../types/duty.types';

/**
 * Gán mã số đăng nhập đơn giản cho từng quân số:
 * - Đồng chí Đoàn Ngọc Sơn (Admin): mã số 0
 * - Các quân số còn lại: số thứ tự 1, 2, 3...
 */
export function getPersonnelLoginCodeMap(personnel: Person[]): Map<string, number> {
  const map = new Map<string, number>();
  let nextCode = 1;
  personnel.forEach((p) => {
    const full = (p.fullName || p.name).trim().toLowerCase();
    if (full === 'đoàn ngọc sơn') {
      map.set(p.name, 0);
    } else {
      map.set(p.name, nextCode++);
    }
  });
  return map;
}

/**
 * Chuyển tên đầy đủ thành tên rút gọn dạng viết tắt chữ cái đầu:
 * Ví dụ: "Nguyễn Văn Bắc" -> "N.V.Bắc", "Đoàn Ngọc Sơn" -> "Đ.N.Sơn"
 */
export function formatShortNameFromFull(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return parts[0] || '';
  const initials = parts
    .slice(0, -1)
    .map((w) => w.charAt(0).toLocaleUpperCase('vi'));
  const lastName = parts[parts.length - 1];
  return `${initials.join('.')}.${lastName}`;
}
