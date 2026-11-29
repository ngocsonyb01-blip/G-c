import { MonthSheet, ShiftCell } from '../types/duty.types';

function normalizeSeedName(name: string): string {
  const trimmed = name.trim();
  if (trimmed === 'Sơn Ts') return 'Sơn Th';
  if (trimmed === 'P. Thắng' || trimmed === 'P.Thắng') return 'Thắng';
  if (trimmed === 'Tùng Tk') return 'Tùng Tđ';
  return trimmed;
}

export function mkEntry(assigned: string, actual: string | null = null): ShiftCell {
  const cleanAssigned = assigned ? normalizeSeedName(assigned) : '';
  const cleanActual = actual !== null ? normalizeSeedName(actual) : cleanAssigned;
  return { assigned: cleanAssigned, actual: cleanActual };
}

export function mkLockedEntry(): ShiftCell {
  return { assigned: '', actual: '', locked: true };
}

/**
 * Dữ liệu gốc 12 tháng năm 2026 đã chuẩn hóa:
 * - Khung giờ 17.45-20.00 -> 18-20, 04.00-05.45 -> 04-06
 * - Bảo toàn nguyên vẹn cặp { assigned, actual } cho các ca đổi (vd: Sơn Tk (Thắng))
 */
export const SCHEDULES_2026_SEED: MonthSheet[] = [
  {
    id: 'T01_2026',
    monthNum: 1,
    year: 2026,
    name: 'Tháng 01/2026',
    shortName: 'T01',
    days: [
      { date: '2026-01-13', shifts: [mkEntry('Thắng'), mkEntry('Tuấn'), mkEntry('Sơn Tđ'), mkEntry('Sơn Tk'), mkEntry('Tùng Th'), mkEntry('Tú')] },
      { date: '2026-01-14', shifts: [mkEntry('Sơn Ts'), mkEntry('Đức'), mkEntry('Quang'), mkEntry('Tùng Tk'), mkEntry('Quân'), mkEntry('Thuấn')] },
      { date: '2026-01-15', shifts: [mkEntry('Hải'), mkEntry('Thắng'), mkEntry('Tuấn'), mkEntry('Sơn Tđ'), mkEntry('Sơn Tk'), mkEntry('Tùng Th')] },
      { date: '2026-01-16', shifts: [mkEntry('Huy'), mkEntry('Sơn Ts'), mkEntry('Đức'), mkEntry('Quang'), mkEntry('Tùng Tk'), mkEntry('Quân')] },
      { date: '2026-01-17', shifts: [mkEntry('Tú'), mkEntry('Hải'), mkEntry('Thắng'), mkEntry('Thuấn'), mkEntry('Huy'), mkEntry('Sơn Tk')] },
      { date: '2026-01-18', shifts: [mkEntry('Thuấn'), mkEntry('Huy'), mkEntry('Sơn Ts'), mkEntry('Đức'), mkEntry('Quang'), mkEntry('Tùng Tk')] },
      { date: '2026-01-19', shifts: [mkEntry('Tùng Th'), mkEntry('Tú'), mkEntry('Hải'), mkEntry('Quân'), mkEntry('Tuấn'), mkEntry('Sơn Tđ')] },
    ],
  },
  {
    id: 'T02_2026',
    monthNum: 2,
    year: 2026,
    name: 'Tháng 02/2026',
    shortName: 'T02',
    days: [
      { date: '2026-02-08', shifts: [mkEntry('Sơn Tk'), mkEntry('Thắng'), mkEntry('Thuấn'), mkEntry('Huy'), mkEntry('Sơn Ts', 'Thuấn'), mkEntry('Đức', 'Huy')] },
      { date: '2026-02-09', shifts: [mkEntry('Tùng Tk'), mkEntry('Sơn Tđ'), mkEntry('Tùng Th'), mkEntry('Tú'), mkEntry('Hải'), mkEntry('Quân')] },
      { date: '2026-02-10', shifts: [mkEntry('Quang'), mkEntry('Tuấn'), mkEntry('Sơn Tk', 'Thắng'), mkEntry('Thắng'), mkEntry('Thuấn', 'Sơn Ts'), mkEntry('Huy', 'Đức')] },
      { date: '2026-02-11', shifts: [mkEntry('Đức'), mkEntry('Sơn Ts'), mkEntry('Tùng Tk'), mkEntry('Tùng Th'), mkEntry('Sơn Tđ'), mkEntry('Tú')] },
      { date: '2026-02-12', shifts: [mkEntry('Quân'), mkEntry('Hải'), mkEntry('Quang'), mkEntry('Tuấn'), mkEntry('Sơn Tk'), mkEntry('Thắng', 'Sơn Tk')] },
    ],
  },
  {
    id: 'T03_2026',
    monthNum: 3,
    year: 2026,
    name: 'Tháng 03/2026',
    shortName: 'T03',
    days: [
      { date: '2026-03-06', shifts: [mkEntry('Tùng Th'), mkEntry('Huy'), mkEntry('Quân'), mkEntry('Tuấn'), mkEntry('Quang'), mkEntry('Hải')] },
      { date: '2026-03-08', shifts: [mkEntry('Huy'), mkEntry('Quang'), mkEntry('Tú'), mkEntry('Hải'), mkEntry('Tùng Tk'), mkEntry('Sơn Tk')] },
      { date: '2026-03-16', shifts: [mkEntry('Sơn Ts'), mkEntry('Sơn Tk'), mkEntry('Tuấn'), mkEntry('Hải'), mkEntry('Thắng'), mkEntry('Quân')] },
      { date: '2026-03-17', shifts: [mkEntry('Hải'), mkEntry('Huy'), mkEntry('Quang'), mkEntry('Tú'), mkEntry('Sơn Ts'), mkEntry('Tùng Tk')] },
      { date: '2026-03-18', shifts: [mkEntry('Tùng Tk'), mkEntry('Sơn Ts'), mkEntry('Sơn Tk'), mkEntry('Tuấn'), mkEntry('Tú'), mkEntry('Quang')] },
      { date: '2026-03-19', shifts: [mkEntry('Sơn Tk'), mkEntry('Tùng Tk'), mkEntry('Huy'), mkEntry('Quân'), mkEntry('Tuấn'), mkEntry('Sơn Ts')] },
      { date: '2026-03-20', shifts: [mkEntry('Tú'), mkEntry('Hải'), mkEntry('Tùng Tk'), mkEntry('Quang'), mkEntry('Quân'), mkEntry('Tuấn')] },
      { date: '2026-03-21', shifts: [mkEntry('Quang'), mkEntry('Quân'), mkEntry('Hải'), mkEntry('Tùng Tk'), mkEntry('Huy'), mkEntry('Tú')] },
      { date: '2026-03-22', shifts: [mkEntry('Tuấn'), mkEntry('Tú'), mkEntry('Quân'), mkEntry('Sơn Tk'), mkEntry('Sơn Ts'), mkEntry('Huy')] },
    ],
  },
  {
    id: 'T04_2026',
    monthNum: 4,
    year: 2026,
    name: 'Tháng 04/2026',
    shortName: 'T04',
    days: [
      { date: '2026-04-09', shifts: [mkEntry('Quang', 'Huy'), mkEntry('Sơn Tk', 'Huy'), mkEntry('Huy'), mkEntry('Tú', 'Sơn Tk'), mkEntry('Quân'), mkEntry('Sơn Ts')] },
      { date: '2026-04-24', shifts: [mkEntry('Huy', 'Quang'), mkEntry('Tùng Tk'), mkEntry('Hải'), mkEntry('Tuấn'), mkEntry('Tú'), mkEntry('Quân')] },
      { date: '2026-04-25', shifts: [mkEntry('Quân'), mkEntry('Sơn Ts', 'Quân'), mkEntry('Tùng Tk', 'Quân'), mkEntry('Sơn Tk', 'Tuấn'), mkEntry('Tuấn', 'Tú'), mkEntry('Tú')] },
      { date: '2026-04-26', shifts: [mkEntry('Sơn Tk', 'Huy'), mkEntry('Huy'), mkEntry('Quang'), mkEntry('Tùng Tk'), mkEntry('Hải'), mkEntry('Tuấn')] },
      { date: '2026-04-27', shifts: [mkEntry('Tú', 'Sơn Ts'), mkEntry('Quân', 'Sơn Ts'), mkEntry('Sơn Tk'), mkEntry('Huy', 'Sơn Tk'), mkEntry('Sơn Ts'), mkEntry('Hải')] },
      { date: '2026-04-28', shifts: [mkEntry('Tuấn'), mkEntry('Tú'), mkEntry('Quân', 'Tùng Tk'), mkEntry('Sơn Ts'), mkEntry('Huy', 'Sơn Tk'), mkEntry('Quang')] },
      { date: '2026-04-29', shifts: [mkEntry('Sơn Ts', 'Hải'), mkEntry('Hải', 'Tú'), mkEntry('Tuấn'), mkEntry('Quang'), mkEntry('Sơn Tk'), mkEntry('Tùng Tk')] },
    ],
  },
  {
    id: 'T05_2026',
    monthNum: 5,
    year: 2026,
    name: 'Tháng 05/2026',
    shortName: 'T05',
    days: [
      { date: '2026-05-03', shifts: [mkEntry('Tú'), mkEntry('Sơn Ts'), mkEntry('Sơn Tk'), mkEntry('Quân'), mkEntry('Tuấn'), mkEntry('Tùng Tk')] },
      { date: '2026-05-18', shifts: [mkEntry('Sơn Ts'), mkEntry('Sơn Tk'), mkEntry('P. Thắng'), mkEntry('Tú'), mkEntry('Hải'), mkEntry('Tuấn')] },
      { date: '2026-05-19', shifts: [mkEntry('Sơn Tk'), mkEntry('Quân'), mkEntry('Tuấn'), mkEntry('Hải'), mkEntry('Sơn Ts'), mkEntry('Quang')] },
      { date: '2026-05-20', shifts: [mkEntry('Quân'), mkEntry('Quang'), mkEntry('Hải'), mkEntry('Sơn Tk'), mkEntry('P. Thắng'), mkEntry('Sơn Ts')] },
      { date: '2026-05-21', shifts: [mkEntry('Sơn Tk'), mkEntry('Hải'), mkEntry('Sơn Tk'), mkEntry('Quang'), mkEntry('Quân'), mkEntry('Sơn Tk')] },
      { date: '2026-05-22', shifts: [mkEntry('Quang'), mkEntry('Tuấn'), mkEntry('Sơn Ts'), mkEntry('Tùng Tk'), mkEntry('Tú'), mkEntry('Hải')] },
      { date: '2026-05-23', shifts: [mkEntry('Hải'), mkEntry('Tùng Tk'), mkEntry('Quân'), mkEntry('Tuấn'), mkEntry('Quang'), mkEntry('Tú')] },
    ],
  },
  {
    id: 'T06_2026',
    monthNum: 6,
    year: 2026,
    name: 'Tháng 06/2026',
    shortName: 'T06',
    days: [
      { date: '2026-06-13', shifts: [mkEntry('Sơn Ts'), mkEntry('Quang'), mkEntry('Đức'), mkEntry('Tuấn'), mkEntry('Hải'), mkEntry('Tùng Tk')] },
      { date: '2026-06-14', shifts: [mkEntry('Sơn Tk'), mkEntry('Tuấn'), mkEntry('Thuấn'), mkEntry('Hải'), mkEntry('Sơn Tđ'), mkEntry('Quân')] },
      { date: '2026-06-15', shifts: [mkEntry('Hải'), mkEntry('Đức'), mkEntry('Sơn Tk'), mkEntry('Quang'), mkEntry('Sơn Ts'), mkEntry('Sơn Tđ')] },
      { date: '2026-06-16', shifts: [mkEntry('Tuấn'), mkEntry('Thuấn'), mkEntry('Quang'), mkEntry('Sơn Ts'), mkEntry('Quân'), mkEntry('Đức')] },
      { date: '2026-06-17', shifts: [mkEntry('Tùng Tk'), mkEntry('Quân'), mkEntry('Sơn Tđ'), mkEntry('Thuấn'), mkEntry('Đức'), mkEntry('Tuấn')] },
      { date: '2026-06-18', shifts: [mkEntry('Quang'), mkEntry('Sơn Ts'), mkEntry('Tùng Tk'), mkEntry('Sơn Tđ'), mkEntry('Thuấn'), mkEntry('Sơn Tk')] },
    ],
  },
  {
    id: 'T07_2026',
    monthNum: 7,
    year: 2026,
    name: 'Tháng 07/2026',
    shortName: 'T07',
    days: [
      { date: '2026-07-10', shifts: [mkEntry('Sơn Ts'), mkEntry('Đức'), mkEntry('Tuấn'), mkEntry('Quân'), mkEntry('Thắng'), mkEntry('Tú')] },
      { date: '2026-07-11', shifts: [mkEntry('Tú'), mkEntry('Sơn Tđ'), mkEntry('Sơn Tk'), mkEntry('Tuấn'), mkEntry('Tùng Tk'), mkEntry('Đức')] },
      { date: '2026-07-12', shifts: [mkEntry('Quân'), mkEntry('Tùng Tk'), mkEntry('Thắng'), mkEntry('Sơn Tk'), mkEntry('Sơn Ts'), mkEntry('Thuấn')] },
      { date: '2026-07-13', shifts: [mkEntry('Sơn Tk'), mkEntry('Sơn Tđ'), mkEntry('Đức'), mkEntry('Sơn Ts'), mkEntry('Thuấn'), mkEntry('Tuấn')] },
      { date: '2026-07-14', shifts: [mkEntry('Tùng Tk'), mkEntry('Tuấn'), mkEntry('Thuấn'), mkEntry('Thắng'), mkEntry('Quân'), mkEntry('Sơn Tđ')] },
      { date: '2026-07-15', shifts: [mkEntry('Thuấn'), mkEntry('Quân'), mkEntry('Sơn Tk'), mkEntry('Sơn Tđ'), mkEntry('Đức'), mkEntry('Thắng')] },
      { date: '2026-07-16', shifts: [mkEntry('Thắng'), mkEntry('Sơn Tđ'), mkEntry('Tùng Tk'), mkEntry('Thuấn'), mkEntry('Sơn Tk'), mkEntry('Quân')] },
      { date: '2026-07-17', shifts: [mkEntry('Đức'), mkEntry('Sơn Ts'), mkEntry('Tuấn'), mkEntry('Tú'), mkEntry('Sơn Tđ'), mkEntry('Tùng Tk')] },
    ],
  },
  {
    id: 'T08_2026',
    monthNum: 8,
    year: 2026,
    name: 'Tháng 08/2026',
    shortName: 'T08',
    days: [
      { date: '2026-08-12', shifts: [mkEntry('Sơn Th'), mkEntry('Thắng'), mkEntry('Sơn Tk'), mkEntry('Sơn Tđ'), mkEntry('Quân'), mkEntry('Đức')] },
      { date: '2026-08-13', shifts: [mkEntry('Thắng'), mkEntry('Sơn Tk'), mkEntry('Sơn Tđ'), mkEntry('Quân'), mkEntry('Đức'), mkEntry('Tuấn')] },
      { date: '2026-08-14', shifts: [mkEntry('Sơn Tk'), mkEntry('Sơn Tđ'), mkEntry('Quân'), mkEntry('Đức'), mkEntry('Tuấn'), mkEntry('Tùng Tk')] },
      { date: '2026-08-15', shifts: [mkEntry('Sơn Tđ'), mkEntry('Quân'), mkEntry('Đức'), mkEntry('Tuấn'), mkEntry('Tùng Tk'), mkEntry('Sơn Th')] },
      { date: '2026-08-16', shifts: [mkEntry('Quân'), mkEntry('Đức'), mkEntry('Tuấn'), mkEntry('Tùng Tk'), mkEntry('Sơn Th'), mkEntry('Thắng')] },
      { date: '2026-08-17', shifts: [mkEntry('Đức'), mkEntry('Tuấn'), mkEntry('Tùng Tk'), mkEntry('Sơn Th'), mkEntry('Thắng'), mkEntry('Sơn Tk')] },
      { date: '2026-09-01', shifts: [mkEntry('Tuấn'), mkEntry('Tùng Tk'), mkEntry('Sơn Th'), mkEntry('Thắng'), mkEntry('Sơn Tk'), mkEntry('Sơn Tđ')] },
    ],
  },
  {
    id: 'T09_2026',
    monthNum: 9,
    year: 2026,
    name: 'Tháng 09/2026',
    shortName: 'T09',
    days: [
      { date: '2026-09-17', shifts: [mkEntry('Tùng Ts'), mkEntry('Tùng Tđ', 'Sơn Tk'), mkEntry('Sơn Tk'), mkEntry('Quân', 'Sơn Tk'), mkEntry('Bắc', 'Tùng Ts'), mkEntry('Sơn Th')] },
      { date: '2026-09-18', shifts: [mkEntry('Quân', 'Bắc'), mkEntry('Sơn Tk', 'Bắc'), mkEntry('Tuấn'), mkEntry('Bắc'), mkEntry('Tùng Ts'), mkEntry('Tùng Tđ')] },
      { date: '2026-09-19', shifts: [mkEntry('Sơn Tk', 'Quân'), mkEntry('Quân'), mkEntry('Bắc'), mkEntry('Tùng Ts', 'Bắc'), mkEntry('Tuấn'), mkEntry('Thắng')] },
      { date: '2026-09-20', shifts: [mkEntry('Quân'), mkEntry('Bắc', 'Sơn Tk'), mkEntry('Tùng Ts'), mkEntry('Tuấn'), mkEntry('Thắng'), mkEntry('Sơn Th')] },
      { date: '2026-09-21', shifts: [mkEntry('Bắc', 'Quân'), mkEntry('Tùng Ts'), mkEntry('Tuấn'), mkEntry('Thắng'), mkEntry('Sơn Th'), mkEntry('Tùng Tđ')] },
    ],
  },
  {
    id: 'T10_2026',
    monthNum: 10,
    year: 2026,
    name: 'Tháng 10/2026',
    shortName: 'T10',
    days: [
      { date: '2026-10-17', shifts: [mkEntry('Sơn Tk'), mkEntry('Bắc'), mkEntry('Quân'), mkEntry('Sơn Th'), mkEntry('Tùng Th'), mkEntry('Tuấn')] },
      { date: '2026-10-18', shifts: [mkEntry('Bắc'), mkEntry('Quân'), mkEntry('Sơn Th'), mkEntry('Tùng Th'), mkEntry('Tuấn'), mkEntry('Sơn Tk')] },
      { date: '2026-10-19', shifts: [mkEntry('Quân'), mkEntry('Sơn Th'), mkEntry('Tùng Th'), mkEntry('Tuấn'), mkEntry('Sơn Tk'), mkEntry('Bắc')] },
      { date: '2026-10-20', shifts: [mkEntry('Sơn Th'), mkEntry('Tùng Th'), mkEntry('Tuấn'), mkEntry('Sơn Tk'), mkEntry('Bắc'), mkEntry('Quân')] },
      { date: '2026-10-21', shifts: [mkEntry('Tùng Th'), mkEntry('Tuấn'), mkEntry('Sơn Tk'), mkEntry('Bắc'), mkEntry('Quân'), mkEntry('Sơn Th')] },
    ],
  },
  {
    id: 'T11_2026',
    monthNum: 11,
    year: 2026,
    name: 'Tháng 11/2026',
    shortName: 'T11',
    days: [
      { date: '2026-11-07', shifts: [mkEntry('Quân'), mkEntry('Sơn Tk'), mkEntry('Bắc'), mkEntry('Tuấn'), mkEntry('Tùng Th'), mkEntry('Tú')] },
      { date: '2026-11-08', shifts: [mkEntry('Bắc'), mkEntry('Quân'), mkEntry('Sơn Th'), mkEntry('Tú'), mkEntry('Tùng Tđ'), mkEntry('Tùng Ts')] },
      { date: '2026-11-09', shifts: [mkEntry('Tùng Tđ'), mkEntry('Tú'), mkEntry('Tùng Ts'), mkEntry('Sơn Th'), mkEntry('Quân'), mkEntry('Tuấn')] },
      { date: '2026-11-10', shifts: [mkEntry('Tùng Ts'), mkEntry('Tùng Tđ'), mkEntry('Tú'), mkEntry('Tùng Th'), mkEntry('Sơn Tk'), mkEntry('Bắc')] },
      { date: '2026-11-11', shifts: [mkEntry('Tùng Th'), mkEntry('Tuấn'), mkEntry('Sơn Tk'), mkEntry('Tùng Ts'), mkEntry('Sơn Th'), mkEntry('Tùng Tđ')] },
    ],
  },
  {
    id: 'T12_2026',
    monthNum: 12,
    year: 2026,
    name: 'Tháng 12/2026',
    shortName: 'T12',
    days: [
      { date: '2026-12-13', shifts: [mkEntry('Tùng Th'), mkEntry('Tuấn'), mkEntry('Sơn Tk'), mkEntry('Bắc'), mkEntry('Quân'), mkEntry('Sơn Th')] },
      { date: '2026-12-14', shifts: [mkEntry('Tùng Tđ'), mkEntry('Tùng Th'), mkEntry('Tuấn'), mkEntry('Sơn Tk'), mkEntry('Bắc'), mkEntry('Quân')] },
      { date: '2026-12-15', shifts: [mkEntry('Tùng Ts'), mkEntry('Tùng Tđ'), mkEntry('Tùng Th'), mkEntry('Tuấn'), mkEntry('Sơn Tk'), mkEntry('Bắc')] },
      { date: '2026-12-16', shifts: [mkEntry('Tú'), mkEntry('Tùng Ts'), mkEntry('Tùng Tđ'), mkEntry('Tùng Th'), mkEntry('Tuấn'), mkEntry('Sơn Tk')] },
      { date: '2026-12-17', shifts: [mkEntry('Sơn Th'), mkEntry('Tú'), mkEntry('Tùng Ts'), mkEntry('Tùng Tđ'), mkEntry('Tùng Th'), mkEntry('Tuấn')] },
      { date: '2026-12-18', shifts: [mkEntry('Quân'), mkEntry('Sơn Th'), mkEntry('Tú'), mkEntry('Tùng Ts'), mkEntry('Tùng Tđ'), mkEntry('Tùng Th')] },
      { date: '2026-12-19', shifts: [mkEntry('Bắc'), mkEntry('Quân'), mkEntry('Sơn Th'), mkLockedEntry(), mkLockedEntry(), mkLockedEntry()] },
    ],
  },
];
