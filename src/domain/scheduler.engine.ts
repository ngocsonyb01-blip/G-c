import { SHIFTS } from '../data/constants';
import { DaySchedule, MonthSheet, Person, ShiftMeta } from '../types/duty.types';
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
  monthExpected?: number;
  draftLate: number;
  draftFriSat: number;
  draftShifts: Record<string, number>;
  shifts: Record<string, number>;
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

function isAvailableOnDate(
  person: string,
  dateIso: string,
  availability?: Record<string, string[]>
): boolean {
  if (!availability || !availability[person]) return true;
  return availability[person].includes(dateIso);
}

export function computeMonthExpectedByPerson(
  pool: string[],
  startDateIso: string,
  numDays: number,
  existingDays?: DaySchedule[],
  availability?: Record<string, string[]>,
  customDates?: string[],
  shiftCount = 6
): Record<string, number> {
  const expected: Record<string, number> = {};
  pool.forEach((n) => {
    expected[n] = 0;
  });

  const datesList =
    customDates && customDates.length > 0
      ? customDates
      : Array.from({ length: numDays }, (_, i) => addDaysISO(startDateIso, i));

  datesList.forEach((iso, dIdx) => {
    const lockedCount =
      existingDays?.[dIdx]?.shifts.filter((s) => Boolean(s.locked)).length ?? 0;
    const openShifts = Math.max(0, shiftCount - lockedCount);
    const present = pool.filter((n) => isAvailableOnDate(n, iso, availability));
    if (present.length === 0) return;
    const share = openShifts / present.length;
    present.forEach((n) => {
      expected[n] += share;
    });
  });
  return expected;
}

/**
 * Sửa các ca bị trùng khung giờ trong cùng tháng bằng cách hoán đổi giữa 2 ngày
 * (giữ nguyên tổng số ca của từng người, tôn trọng ngày có mặt và đảm bảo mỗi đêm vẫn đủ người khác nhau).
 */
function repairDuplicateShifts(
  days: DaySchedule[],
  availability?: Record<string, string[]>,
  shiftCount = 6
): void {
  const buildCounts = () => {
    const counts: Record<string, number[]> = {};
    days.forEach((d) => {
      d.shifts.forEach((cell, sIdx) => {
        if (!cell.assigned || cell.locked) return;
        if (!counts[cell.assigned]) counts[cell.assigned] = new Array(shiftCount).fill(0);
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
      for (let s1 = 0; s1 < shiftCount; s1++) {
        const c1 = days[d1].shifts[s1];
        if (!c1 || !c1.assigned || c1.locked) continue;
        const p1 = c1.assigned;
        if (counts[p1][s1] <= 1) continue;

        // Thử đổi trong cùng ngày d1 trước
        for (let s2 = 0; s2 < shiftCount; s2++) {
          if (s2 === s1) continue;
          const c2 = days[d1].shifts[s2];
          if (!c2 || !c2.assigned || c2.locked) continue;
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
          for (let s2 = 0; s2 < shiftCount; s2++) {
            const c2 = days[d2].shifts[s2];
            if (!c2 || !c2.assigned || c2.locked) continue;
            const p2 = c2.assigned;
            if (setD1.has(p2)) continue;
            if (
              counts[p1][s2] === 0 &&
              counts[p2][s1] === 0 &&
              isAvailableOnDate(p2, days[d1].date, availability) &&
              isAvailableOnDate(p1, days[d2].date, availability)
            ) {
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
  lockedSlots?: boolean[],
  availability?: Record<string, string[]>,
  shiftList: ShiftMeta[] = SHIFTS
): DaySchedule {
  const dInfo = getDayInfo(dateIso);
  const shiftCount = shiftList.length;
  const dayShifts = new Array(shiftCount);
  const unlockedIndices: number[] = [];

  for (let sIdx = 0; sIdx < shiftCount; sIdx++) {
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

  const sortRank = (a: string, b: string) => {
    const ta = tracker[a];
    const tb = tracker[b];
    const ratioA = ta.draftTotal / Math.max(0.5, ta.monthExpected ?? 1);
    const ratioB = tb.draftTotal / Math.max(0.5, tb.monthExpected ?? 1);
    const baseA =
      ratioA * 1000 +
      ta.heSo * 120 +
      ta.diffExpected * 10 +
      (dInfo.isWeekend ? ta.draftFriSat * 10 + ta.friSatRatio * 12 : 0);
    const baseB =
      ratioB * 1000 +
      tb.heSo * 120 +
      tb.diffExpected * 10 +
      (dInfo.isWeekend ? tb.draftFriSat * 10 + tb.friSatRatio * 12 : 0);
    return baseA - baseB || a.localeCompare(b, 'vi');
  };

  // Bước 1: Ưu tiên chọn từ những người có mặt trong ngày dateIso
  const availableToday = pool.filter((n) => isAvailableOnDate(n, dateIso, availability));
  const rankedAvailable = [...availableToday].sort(sortRank);
  const chosenPeople: string[] = rankedAvailable.slice(0, needCount);

  if (chosenPeople.length < needCount) {
    const fallbackPool = pool
      .filter((n) => !chosenPeople.includes(n))
      .sort(sortRank);
    for (const n of fallbackPool) {
      if (chosenPeople.length >= needCount) break;
      chosenPeople.push(n);
    }
    while (chosenPeople.length < needCount && pool.length > 0) {
      chosenPeople.push(pool[chosenPeople.length % pool.length]);
    }
  }

  // Bước 2: Ghép tối ưu những người được chọn vào các ca chưa khóa để:
  // (1) không lặp cùng khung giờ trong tháng (draftShifts * 10000),
  // (2) cân bằng từng khung giờ lũy kế (shifts[sh.id] * 25, phân biệt 18-20 với 22-24, 02-04...),
  // (3) cân bằng ca sớm/khuya (draftLate, latePct)
  const assignedPeople = findBestSlotAssignment(chosenPeople, unlockedIndices, (person, sIdx) => {
    const t = tracker[person];
    const sh = shiftList[sIdx];
    return (
      (t.draftShifts[sh.id] || 0) * 10000 +
      (t.shifts[sh.id] || 0) * 25 +
      (sh.period === 'late' ? t.draftLate * 8 + t.latePct * 0.12 : 0)
    );
  });

  unlockedIndices.forEach((sIdx, pos) => {
    const chosen = assignedPeople[pos];
    const sh = shiftList[sIdx];
    dayShifts[sIdx] = mkShiftCell(chosen);

    const tc = tracker[chosen];
    tc.draftTotal++;
    if (sh.period === 'late') tc.draftLate++;
    if (dInfo.isWeekend) tc.draftFriSat++;
    tc.draftShifts[sh.id] = (tc.draftShifts[sh.id] || 0) + 1;
    tc.shifts[sh.id] = (tc.shifts[sh.id] || 0) + 1;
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
  existingDays?: DaySchedule[],
  availability?: Record<string, string[]>,
  customDates?: string[],
  shiftConfigs?: ShiftMeta[]
): DaySchedule[] {
  const shiftList = shiftConfigs && shiftConfigs.length > 0 ? shiftConfigs : SHIFTS;
  const datesList =
    customDates && customDates.length > 0
      ? customDates
      : Array.from({ length: numDays }, (_, i) => addDaysISO(startDateIso, i));

  const baseStats = computeFairnessStats(baseSheets, personnel);
  const monthExpectedMap = computeMonthExpectedByPerson(
    pool,
    startDateIso,
    datesList.length,
    existingDays,
    availability,
    datesList,
    shiftList.length
  );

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
      monthExpected: monthExpectedMap[name] ?? 0,
      draftLate: 0,
      draftFriSat: 0,
      draftShifts: {},
      shifts: rec ? { ...rec.shifts } : {},
      lastDayIdx: -99,
      lastShiftIdx: -1,
    };
  });

  const days: DaySchedule[] = [];
  datesList.forEach((iso, dIdx) => {
    const lockedSlots = existingDays?.[dIdx]?.shifts.map((s) => Boolean(s.locked));
    days.push(
      pickFairPersonnelForDay(pool, iso, dIdx, tracker, lockedSlots, availability, shiftList)
    );
  });
  repairDuplicateShifts(days, availability, shiftList.length);
  return days;
}

export function buildRotatingDays(
  pool: string[],
  startDateIso: string,
  numDays: number,
  baseSheets: MonthSheet[],
  personnel: Person[] = [],
  existingDays?: DaySchedule[],
  availability?: Record<string, string[]>,
  customDates?: string[],
  shiftConfigs?: ShiftMeta[]
): DaySchedule[] {
  const shiftList = shiftConfigs && shiftConfigs.length > 0 ? shiftConfigs : SHIFTS;
  const shiftCount = shiftList.length;
  const datesList =
    customDates && customDates.length > 0
      ? customDates
      : Array.from({ length: numDays }, (_, i) => addDaysISO(startDateIso, i));

  const stats = computeFairnessStats(baseSheets, personnel);
  const monthExpectedMap = computeMonthExpectedByPerson(
    pool,
    startDateIso,
    datesList.length,
    existingDays,
    availability,
    datesList,
    shiftCount
  );
  const ordered = [...pool].sort((a, b) => {
    const ra = stats.rows.find((r) => r.name === a);
    const rb = stats.rows.find((r) => r.name === b);
    const ha = ra && ra.total > 0 ? ra.heSo : 0.95;
    const hb = rb && rb.total > 0 ? rb.heSo : 0.95;
    return ha - hb || (ra?.diffExpected ?? 0) - (rb?.diffExpected ?? 0) || a.localeCompare(b, 'vi');
  });

  const draftTotalByPerson: Record<string, number> = {};
  const draftShiftsByPerson: Record<string, Record<string, number>> = {};
  const histShiftsByPerson: Record<string, Record<string, number>> = {};
  ordered.forEach((name) => {
    const rec = stats.rows.find((r) => r.name === name);
    draftTotalByPerson[name] = 0;
    draftShiftsByPerson[name] = {};
    histShiftsByPerson[name] = rec ? { ...rec.shifts } : {};
  });

  const hasCustomAvailability = Boolean(
    availability && Object.keys(availability).length > 0
  );

  const days: DaySchedule[] = [];
  let cursor = 0;
  datesList.forEach((iso, dIdx) => {
    const lockedSlots = existingDays?.[dIdx]?.shifts.map((s) => Boolean(s.locked));
    const shifts = new Array(shiftCount);
    const unlockedIndices: number[] = [];
    for (let sIdx = 0; sIdx < shiftCount; sIdx++) {
      if (lockedSlots?.[sIdx]) {
        shifts[sIdx] = { assigned: '', actual: '', locked: true };
      } else {
        unlockedIndices.push(sIdx);
      }
    }

    const needCount = unlockedIndices.length;
    const chosenPeople: string[] = [];

    if (!hasCustomAvailability) {
      for (let i = 0; i < needCount; i++) {
        chosenPeople.push(ordered[cursor % ordered.length]);
        cursor++;
      }
    } else {
      const orderIdxMap = new Map(ordered.map((n, idx) => [n, idx]));
      const availableToday = ordered.filter((n) =>
        isAvailableOnDate(n, iso, availability)
      );
      availableToday.sort((a, b) => {
        const ra = draftTotalByPerson[a] / Math.max(0.5, monthExpectedMap[a] ?? 1);
        const rb = draftTotalByPerson[b] / Math.max(0.5, monthExpectedMap[b] ?? 1);
        if (Math.abs(ra - rb) > 0.001) return ra - rb;
        return (orderIdxMap.get(a) ?? 0) - (orderIdxMap.get(b) ?? 0);
      });
      chosenPeople.push(...availableToday.slice(0, needCount));
      if (chosenPeople.length < needCount) {
        for (const n of ordered) {
          if (chosenPeople.length >= needCount) break;
          if (!chosenPeople.includes(n)) chosenPeople.push(n);
        }
      }
    }

    const assignedPeople = findBestSlotAssignment(chosenPeople, unlockedIndices, (person, sIdx) => {
      const shId = shiftList[sIdx].id;
      return (
        (draftShiftsByPerson[person][shId] || 0) * 10000 +
        (histShiftsByPerson[person][shId] || 0) * 25
      );
    });

    unlockedIndices.forEach((sIdx, pos) => {
      const person = assignedPeople[pos];
      const shId = shiftList[sIdx].id;
      draftTotalByPerson[person] = (draftTotalByPerson[person] || 0) + 1;
      draftShiftsByPerson[person][shId] = (draftShiftsByPerson[person][shId] || 0) + 1;
      histShiftsByPerson[person][shId] = (histShiftsByPerson[person][shId] || 0) + 1;
      shifts[sIdx] = mkShiftCell(person);
    });

    days.push({ date: iso, shifts });
  });
  repairDuplicateShifts(days, availability, shiftCount);
  return days;
}

export function buildBlankDays(
  startDateIso: string,
  numDays: number,
  customDates?: string[],
  shiftCount = 6
): DaySchedule[] {
  const datesList =
    customDates && customDates.length > 0
      ? customDates
      : Array.from({ length: numDays }, (_, i) => addDaysISO(startDateIso, i));
  return datesList.map((iso) => ({
    date: iso,
    shifts: Array.from({ length: shiftCount }, () => mkShiftCell('')),
  }));
}
