import { SHIFTS } from '../data/constants';
import {
  DaySchedule,
  FairnessStat,
  MonthSheet,
  Person,
  ShiftId,
  StatsSummary,
} from '../types/duty.types';
import { addDaysISO, getDayInfo, parseISODate, toISODate } from './date.utils';
import { computeFairnessStats } from './fairness.engine';

export type LookupDutyStatus = 'Trực chính' | 'Gác thay' | 'Nhờ gác';

export interface PersonLookupRecord {
  sheetId: string;
  sheetName: string;
  date: string;
  dayShort: string;
  shiftIdx: number;
  shiftLabel: string;
  assigned: string;
  actual: string;
  status: LookupDutyStatus;
}

export interface PersonLookupResult {
  name: string;
  stat: FairnessStat | null;
  records: PersonLookupRecord[];
  directCount: number;
  coverCount: number;
  delegatedCount: number;
}

export function getMonthStats(sheet: MonthSheet, personnel: Person[] = []): StatsSummary {
  return computeFairnessStats([sheet], personnel);
}

export function getCumulativeStatsUpTo(
  sheets: MonthSheet[],
  sheetId: string,
  personnel: Person[] = []
): StatsSummary {
  const idx = sheets.findIndex((s) => s.id === sheetId);
  const slice = idx >= 0 ? sheets.slice(0, idx + 1) : sheets;
  return computeFairnessStats(slice, personnel);
}

export function getAllTimeStats(
  sheets: MonthSheet[],
  personnel: Person[] = []
): StatsSummary {
  return computeFairnessStats(sheets, personnel);
}

export function getPersonLookupData(
  sheets: MonthSheet[],
  personName: string,
  personnel: Person[] = []
): PersonLookupResult {
  const summary = computeFairnessStats(sheets, personnel);
  const stat = summary.rows.find((r) => r.name === personName) || null;
  const records: PersonLookupRecord[] = [];

  let directCount = 0;
  let coverCount = 0;
  let delegatedCount = 0;

  sheets.forEach((sheet) => {
    sheet.days.forEach((day) => {
      const dInfo = getDayInfo(day.date);
      day.shifts.forEach((cell, sIdx) => {
        const assigned = cell.assigned || '';
        const actual = cell.actual || assigned;
        const involves = assigned === personName || actual === personName;
        if (!involves) return;

        let status: LookupDutyStatus = 'Trực chính';
        if (actual === personName && assigned && assigned !== personName) {
          status = 'Gác thay';
          coverCount++;
        } else if (assigned === personName && actual && actual !== personName) {
          status = 'Nhờ gác';
          delegatedCount++;
        } else {
          directCount++;
        }

        const shiftMeta = SHIFTS[sIdx];
        records.push({
          sheetId: sheet.id,
          sheetName: sheet.shortName,
          date: day.date,
          dayShort: dInfo.short,
          shiftIdx: sIdx,
          shiftLabel: shiftMeta ? (shiftMeta.label as ShiftId) : `${sIdx}`,
          assigned,
          actual,
          status,
        });
      });
    });
  });

  // Mới nhất lên đầu
  records.sort((a, b) => b.date.localeCompare(a.date) || b.shiftIdx - a.shiftIdx);

  return {
    name: personName,
    stat,
    records,
    directCount,
    coverCount,
    delegatedCount,
  };
}

export interface UpcomingDutyResult {
  sheet: MonthSheet;
  day: DaySchedule;
  status: 'today' | 'upcoming' | 'past';
  daysUntil: number;
}

/**
 * Tìm đêm gác gần nhất theo thời gian thực:
 * - Nếu đúng ngày hôm nay (day.date === todayIso) -> status = 'today' (hiển thị màu đỏ)
 * - Nếu là ngày sắp tới (day.date > todayIso) -> status = 'upcoming' (hiển thị màu xanh)
 * - Nếu toàn bộ lịch đều đã qua -> trả về đêm gần nhất đã qua ('past')
 */
export function findUpcomingDutyDay(
  sheets: MonthSheet[],
  todayIso: string = toISODate(new Date())
): UpcomingDutyResult | null {
  const allDays: { sheet: MonthSheet; day: DaySchedule }[] = [];
  sheets.forEach((sheet) => {
    sheet.days.forEach((day) => {
      allDays.push({ sheet, day });
    });
  });

  if (allDays.length === 0) return null;
  allDays.sort((a, b) => a.day.date.localeCompare(b.day.date));

  const upcoming = allDays.find((item) => item.day.date >= todayIso);
  if (upcoming) {
    const tDate = parseISODate(todayIso).getTime();
    const dDate = parseISODate(upcoming.day.date).getTime();
    const daysUntil = Math.round((dDate - tDate) / (1000 * 60 * 60 * 24));
    return {
      sheet: upcoming.sheet,
      day: upcoming.day,
      status: daysUntil === 0 ? 'today' : 'upcoming',
      daysUntil,
    };
  }

  const latest = allDays[allDays.length - 1];
  const tDate = parseISODate(todayIso).getTime();
  const dDate = parseISODate(latest.day.date).getTime();
  const daysUntil = Math.round((dDate - tDate) / (1000 * 60 * 60 * 24));
  return {
    sheet: latest.sheet,
    day: latest.day,
    status: 'past',
    daysUntil,
  };
}

/**
 * Trả về danh sách thẻ lịch gác hiển thị trên Trang chủ:
 * - Nếu hôm nay có lịch (màu đỏ) VÀ ngày mai cũng có lịch (màu xanh), trả về cả 2 thẻ.
 * - Ngược lại trả về 1 thẻ ngày sắp tới gần nhất (hoặc ngày gần nhất đã qua).
 */
export function findHomeDutyCards(
  sheets: MonthSheet[],
  todayIso: string = toISODate(new Date())
): UpcomingDutyResult[] {
  const allDays: { sheet: MonthSheet; day: DaySchedule }[] = [];
  sheets.forEach((sheet) => {
    sheet.days.forEach((day) => {
      allDays.push({ sheet, day });
    });
  });

  if (allDays.length === 0) return [];
  allDays.sort((a, b) => a.day.date.localeCompare(b.day.date));

  const todayItem = allDays.find((item) => item.day.date === todayIso);
  if (todayItem) {
    const cards: UpcomingDutyResult[] = [
      {
        sheet: todayItem.sheet,
        day: todayItem.day,
        status: 'today',
        daysUntil: 0,
      },
    ];
    const tomorrowIso = addDaysISO(todayIso, 1);
    const tomorrowItem = allDays.find((item) => item.day.date === tomorrowIso);
    if (tomorrowItem) {
      cards.push({
        sheet: tomorrowItem.sheet,
        day: tomorrowItem.day,
        status: 'upcoming',
        daysUntil: 1,
      });
    }
    return cards;
  }

  const single = findUpcomingDutyDay(sheets, todayIso);
  return single ? [single] : [];
}
