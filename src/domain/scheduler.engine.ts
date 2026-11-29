import { SHIFTS } from '../data/constants';
import { DaySchedule, MonthSheet, Person, ShiftId } from '../types/duty.types';
import { addDaysISO, getDayInfo } from './date.utils';
import { computeFairnessStats } from './fairness.engine';
import { getPersonName, mkShiftCell } from './shift.utils';

export interface PersonSchedulerTracker {
  name: string;
  diffExpected: number;
  ratePct: number;
  heSo: number;
  latePct: number;
  friSatRatio: number;
  draftTotal: number;
  draftLate: number;
  draftFriSat: number;
  draftShifts: Record<ShiftId, number>;
  shifts: Record<ShiftId, number>;
  lastDayIdx: number;
  lastShiftIdx: number;
}

export function countShiftsByPerson(days: DaySchedule[]): Record<string, number> {
  const counts: Record<string, number> = {};
  days.forEach((d) => {
    d.shifts.forEach((s) => {
      const n = getPersonName(s);
      if (n) counts[n] = (counts[n] || 0) + 1;
    });
  });
  return counts;
}

export function getRecentPersonnelPool(
  sheets: MonthSheet[],
  personnel: Person[]
): Set<string> {
  const activeNames = new Set(personnel.filter((p) => p.active).map((p) => p.name));
  const lastMonths = sheets.slice(-2);
  const recentSet = new Set<string>();
  lastMonths.forEach((m) =>
    m.days.forEach((d) =>
      d.shifts.forEach((s) => {
        const p = getPersonName(s);
        if (p && (activeNames.size === 0 || activeNames.has(p))) {
          recentSet.add(p);
        }
      })
    )
  );
  if (recentSet.size >= 6) return recentSet;
  if (activeNames.size >= 6) return activeNames;
  return new Set(personnel.map((p) => p.name));
}

export function getNextMonthInfo(sheets: MonthSheet[]): { monthNum: number; year: number } {
  const lastM = sheets[sheets.length - 1];
  if (!lastM) return { monthNum: 1, year: 2027 };
  let nextM = lastM.monthNum + 1;
  let nextY = lastM.year;
  if (nextM > 12) {
    nextM = 1;
    nextY += 1;
  }
  return { monthNum: nextM, year: nextY };
}

/**
 * Tìm cách ghép tối ưu giữa danh sách người trực đêm nay (<= 6 người) và các ca chưa khóa
 * bằng duyệt hoán vị (tối đa 6! = 720), đảm bảo không trùng khung giờ ca trong tháng nếu có thể.
 */
function findBestSlotAssignment(
  chosenPeople: string[],
  unlockedIndices: number[],
  scoreFn: (person: string, sIdx: number) => number
): string[] {
  const k = unlockedIndices.length;
  if (k === 0) return [];
  const used = new Array<boolean>(chosenPeople.length).fill(false);
  const current = new Array<string>(k);
  let bestScore = Infinity;
  let bestAssign = chosenPeople.slice(0, k);

  function backtrack(pos: number, accScore: number) {
    if (accScore >= bestScore) return;
    if (pos === k) {
      bestScore = accScore;
      bestAssign = [...current];
      return;
    }
    const sIdx = unlockedIndices[pos];
    for (let i = 0; i < chosenPeople.length; i++) {
      if (used[i]) continue;
      used[i] = true;
      current[pos] = chosenPeople[i];
      backtrack(pos + 1, accScore + scoreFn(chosenPeople[i], sIdx));
      used[i] = false;
    }
  }

  backtrack(0, 0);
  return bestAssign;
}

/**
 * Sửa các ca bị trùng khung giờ trong cùng tháng bằng cách hoán đổi giữa 2 ngày
 * (giữ nguyên tổng số ca của từng người và đảm bảo mỗi đêm vẫn đủ 6 người khác nhau).
 */
function repairDuplicateShifts(days: DaySchedule[]): void {
  const buildCounts = () => {
    const counts: Record<string, number[]> = {};
    days.forEach((d) => {
      d.shifts.forEach((cell, sIdx) => {
        if (!cell.assigned || cell.locked) return;
        if (!counts[cell.assigned]) counts[cell.assigned] = [0, 0, 0, 0, 0, 0];
        counts[cell.assigned][sIdx]++;
      });
    });
    return counts;
  };

  for (let pass = 0; pass < 40; pass++) {
    const counts = buildCounts();
    let improved = false;

    outer: for (let d1 = 0; d1 < days.length; d1++) {
      const setD1 = new Set(days[d1].shifts.map((c) => c.assigned).filter(Boolean));
      for (let s1 = 0; s1 < 6; s1++) {
        const c1 = days[d1].shifts[s1];
        if (!c1.assigned || c1.locked) continue;
        const p1 = c1.assigned;
        if (counts[p1][s1] <= 1) continue;

        // Thử đổi trong cùng ngày d1 trước
        for (let s2 = 0; s2 < 6; s2++) {
          if (s2 === s1) continue;
          const c2 = days[d1].shifts[s2];
          if (!c2.assigned || c2.locked) continue;
          const p2 = c2.assigned;
          if (counts[p1][s2] === 0 && counts[p2][s1] === 0) {
            days[d1].shifts[s1] = mkShiftCell(p2);
            days[d1].shifts[s2] = mkShiftCell(p1);
            improved = true;
            break outer;
          }
        }

        // Thử đổi chéo giữa ngày d1 và ngày d2
        for (let d2 = 0; d2 < days.length; d2++) {
          if (d2 === d1) continue;
          const setD2 = new Set(days[d2].shifts.map((c) => c.assigned).filter(Boolean));
          if (setD2.has(p1)) continue;
          for (let s2 = 0; s2 < 6; s2++) {
            const c2 = days[d2].shifts[s2];
            if (!c2.assigned || c2.locked) continue;
            const p2 = c2.assigned;
            if (setD1.has(p2)) continue;
            if (counts[p1][s2] === 0 && counts[p2][s1] === 0) {
              days[d1].shifts[s1] = mkShiftCell(p2);
              days[d2].shifts[s2] = mkShiftCell(p1);
              improved = true;
              break outer;
            }
          }
        }
      }
    }

    if (!improved) break;
  }
}

export function pickFairPersonnelForDay(
  pool: string[],
  dateIso: string,
  dayIdx: number,
  tracker: Record<string, PersonSchedulerTracker>,
  lockedSlots?: boolean[]
): DaySchedule {
  const dInfo = getDayInfo(dateIso);
  const dayShifts = new Array(6);
  const unlockedIndices: number[] = [];

  for (let sIdx = 0; sIdx < 6; sIdx++) {
    if (lockedSlots?.[sIdx]) {
      dayShifts[sIdx] = { assigned: '', actual: '', locked: true };
    } else {
      unlockedIndices.push(sIdx);
    }
  }

  const needCount = unlockedIndices.length;
  if (needCount === 0) {
    return { date: dateIso, shifts: dayShifts };
  }

  // Bước 1: Chọn đúng needCount người ưu tiên nhất cho đêm nay (cân bằng tổng ca, hệ số, T6/T7)
  const rankedPool = [...pool].sort((a, b) => {
    const ta = tracker[a];
    const tb = tracker[b];
    const baseA =
      ta.draftTotal * 1000 +
      ta.heSo * 120 +
      ta.diffExpected * 10 +
      (dInfo.isWeekend ? ta.draftFriSat * 10 + ta.friSatRatio * 12 : 0);
    const baseB =
      tb.draftTotal * 1000 +
      tb.heSo * 120 +
      tb.diffExpected * 10 +
      (dInfo.isWeekend ? tb.draftFriSat * 10 + tb.friSatRatio * 12 : 0);
    return baseA - baseB || a.localeCompare(b, 'vi');
  });

  const chosenPeople: string[] = [];
  for (let i = 0; i < needCount; i++) {
    chosenPeople.push(rankedPool[i % rankedPool.length]);
  }

  // Bước 2: Ghép tối ưu những người được chọn vào các ca chưa khóa để:
  // (1) không lặp cùng khung giờ trong tháng (draftShifts * 10000),
  // (2) cân bằng từng khung giờ lũy kế (shifts[sh.id] * 25, phân biệt 18-20 với 22-24, 02-04...),
  // (3) cân bằng ca sớm/khuya (draftLate, latePct)
  const assignedPeople = findBestSlotAssignment(chosenPeople, unlockedIndices, (person, sIdx) => {
    const t = tracker[person];
    const sh = SHIFTS[sIdx];
    return (
      t.draftShifts[sh.id] * 10000 +
      t.shifts[sh.id] * 25 +
      (sh.period === 'late' ? t.draftLate * 8 + t.latePct * 0.12 : 0)
    );
  });

  unlockedIndices.forEach((sIdx, pos) => {
    const chosen = assignedPeople[pos];
    const sh = SHIFTS[sIdx];
    dayShifts[sIdx] = mkShiftCell(chosen);

    const tc = tracker[chosen];
    tc.draftTotal++;
    if (sh.period === 'late') tc.draftLate++;
    if (dInfo.isWeekend) tc.draftFriSat++;
    tc.draftShifts[sh.id]++;
    tc.shifts[sh.id]++;
    tc.lastDayIdx = dayIdx;
    tc.lastShiftIdx = sIdx;
  });

  return { date: dateIso, shifts: dayShifts };
}

export function buildFairDays(
  pool: string[],
  startDateIso: string,
  numDays: number,
  baseSheets: MonthSheet[],
  personnel: Person[] = [],
  existingDays?: DaySchedule[]
): DaySchedule[] {
  const baseStats = computeFairnessStats(baseSheets, personnel);

  const tracker: Record<string, PersonSchedulerTracker> = {};
  pool.forEach((name) => {
    const rec = baseStats.rows.find((r) => r.name === name);
    tracker[name] = {
      name,
      diffExpected: rec ? rec.diffExpected : 0,
      ratePct: rec && rec.total > 0 ? rec.ratePct : 95,
      heSo: rec && rec.total > 0 ? rec.heSo : 0.95,
      latePct: rec && rec.total > 0 ? rec.latePct : 50,
      friSatRatio: rec && rec.total > 0 ? rec.friSat / rec.total : 0.25,
      draftTotal: 0,
      draftLate: 0,
      draftFriSat: 0,
      draftShifts: { '18-20': 0, '20-22': 0, '22-24': 0, '00-02': 0, '02-04': 0, '04-06': 0 },
      shifts: rec
        ? { ...rec.shifts }
        : { '18-20': 0, '20-22': 0, '22-24': 0, '00-02': 0, '02-04': 0, '04-06': 0 },
      lastDayIdx: -99,
      lastShiftIdx: -1,
    };
  });

  const days: DaySchedule[] = [];
  for (let dIdx = 0; dIdx < numDays; dIdx++) {
    const iso = addDaysISO(startDateIso, dIdx);
    const lockedSlots = existingDays?.[dIdx]?.shifts.map((s) => Boolean(s.locked));
    days.push(pickFairPersonnelForDay(pool, iso, dIdx, tracker, lockedSlots));
  }
  repairDuplicateShifts(days);
  return days;
}

export function buildRotatingDays(
  pool: string[],
  startDateIso: string,
  numDays: number,
  baseSheets: MonthSheet[],
  personnel: Person[] = [],
  existingDays?: DaySchedule[]
): DaySchedule[] {
  const stats = computeFairnessStats(baseSheets, personnel);
  const ordered = [...pool].sort((a, b) => {
    const ra = stats.rows.find((r) => r.name === a);
    const rb = stats.rows.find((r) => r.name === b);
    const ha = ra && ra.total > 0 ? ra.heSo : 0.95;
    const hb = rb && rb.total > 0 ? rb.heSo : 0.95;
    return ha - hb || (ra?.diffExpected ?? 0) - (rb?.diffExpected ?? 0) || a.localeCompare(b, 'vi');
  });

  const draftShiftsByPerson: Record<string, Record<ShiftId, number>> = {};
  const histShiftsByPerson: Record<string, Record<ShiftId, number>> = {};
  ordered.forEach((name) => {
    const rec = stats.rows.find((r) => r.name === name);
    draftShiftsByPerson[name] = {
      '18-20': 0,
      '20-22': 0,
      '22-24': 0,
      '00-02': 0,
      '02-04': 0,
      '04-06': 0,
    };
    histShiftsByPerson[name] = rec
      ? { ...rec.shifts }
      : { '18-20': 0, '20-22': 0, '22-24': 0, '00-02': 0, '02-04': 0, '04-06': 0 };
  });

  const days: DaySchedule[] = [];
  let cursor = 0;
  for (let dIdx = 0; dIdx < numDays; dIdx++) {
    const iso = addDaysISO(startDateIso, dIdx);
    const lockedSlots = existingDays?.[dIdx]?.shifts.map((s) => Boolean(s.locked));
    const shifts = new Array(6);
    const unlockedIndices: number[] = [];
    for (let sIdx = 0; sIdx < 6; sIdx++) {
      if (lockedSlots?.[sIdx]) {
        shifts[sIdx] = { assigned: '', actual: '', locked: true };
      } else {
        unlockedIndices.push(sIdx);
      }
    }

    const chosenPeople: string[] = [];
    for (let i = 0; i < unlockedIndices.length; i++) {
      chosenPeople.push(ordered[cursor % ordered.length]);
      cursor++;
    }

    const assignedPeople = findBestSlotAssignment(chosenPeople, unlockedIndices, (person, sIdx) => {
      const shId = SHIFTS[sIdx].id;
      return draftShiftsByPerson[person][shId] * 10000 + histShiftsByPerson[person][shId] * 25;
    });

    unlockedIndices.forEach((sIdx, pos) => {
      const person = assignedPeople[pos];
      const shId = SHIFTS[sIdx].id;
      draftShiftsByPerson[person][shId]++;
      histShiftsByPerson[person][shId]++;
      shifts[sIdx] = mkShiftCell(person);
    });

    days.push({ date: iso, shifts });
  }
  repairDuplicateShifts(days);
  return days;
}

export function buildBlankDays(startDateIso: string, numDays: number): DaySchedule[] {
  const days: DaySchedule[] = [];
  for (let dIdx = 0; dIdx < numDays; dIdx++) {
    const iso = addDaysISO(startDateIso, dIdx);
    days.push({
      date: iso,
      shifts: Array.from({ length: 6 }, () => mkShiftCell('')),
    });
  }
  return days;
}
