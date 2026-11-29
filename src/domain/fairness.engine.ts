import { SHIFTS } from '../data/constants';
import {
  FairnessStat,
  MonthMeta,
  MonthSheet,
  Person,
  ShiftId,
  SortByOption,
  StatsSummary,
} from '../types/duty.types';
import { getDayInfo } from './date.utils';
import { getPersonName } from './shift.utils';

function createEmptyStat(name: string): FairnessStat {
  return {
    name,
    total: 0,
    shifts: { '18-20': 0, '20-22': 0, '22-24': 0, '00-02': 0, '02-04': 0, '04-06': 0 },
    early: 0,
    late: 0,
    fri: 0,
    sat: 0,
    friSat: 0,
    otherDays: 0,
    monthsActive: 0,
    activeDays: 0,
    expected: 0,
    expectedRounded: 0,
    avgPerMonth: 0,
    diffExpected: 0,
    ratePct: 0,
    heSo: 0,
    latePct: 0,
    level: 'Không CT',
    levelCode: 'none',
    byMonth: {},
  };
}

/**
 * Tính toán thống kê công bằng theo quy tắc "Tháng công tác":
 * - Người có > 0 ca trong tháng mới tính là có công tác tháng đó.
 * - Định mức tháng = (Tổng ca tháng) / (Số người có công tác tháng đó).
 * - Hệ số chuẩn = 1.00 (tương ứng ratePct = 100%).
 */
export function computeFairnessStats(
  monthList: MonthSheet[],
  personnelList: (Person | string)[] = []
): StatsSummary {
  const statsMap: Record<string, FairnessStat> = {};

  personnelList.forEach((p) => {
    const name = typeof p === 'string' ? p : p.name;
    if (name && !statsMap[name]) {
      statsMap[name] = createEmptyStat(name);
    }
  });

  const monthMeta: Record<string, MonthMeta> = {};
  let totalDays = 0;
  let totalShifts = 0;
  let totalFriDays = 0;
  let totalSatDays = 0;

  monthList.forEach((m) => {
    const seenInMonth = new Set<string>();
    let mShifts = 0;

    m.days.forEach((d) => {
      totalDays++;
      const dInfo = getDayInfo(d.date);
      if (dInfo.type === 'fri') totalFriDays++;
      if (dInfo.type === 'sat') totalSatDays++;

      d.shifts.forEach((sObj, sIdx) => {
        if (sObj?.locked) return;
        const name = getPersonName(sObj);
        if (!name) return;

        if (!statsMap[name]) {
          statsMap[name] = createEmptyStat(name);
        }

        const rec = statsMap[name];
        const sh = m.shiftConfigs?.[sIdx] || SHIFTS[sIdx];
        if (!sh) return;

        rec.total++;
        if (rec.shifts[sh.id as ShiftId] !== undefined) {
          rec.shifts[sh.id as ShiftId]++;
        }
        if (sh.period === 'early') rec.early++;
        else rec.late++;

        if (dInfo.type === 'fri') {
          rec.fri++;
          rec.friSat++;
        } else if (dInfo.type === 'sat') {
          rec.sat++;
          rec.friSat++;
        } else {
          rec.otherDays++;
        }

        rec.byMonth[m.id] = (rec.byMonth[m.id] || 0) + 1;
        seenInMonth.add(name);
        mShifts++;
        totalShifts++;
      });
    });

    // Nếu tháng có danh sách tham gia gác cố định, toàn bộ thành viên trong danh sách đều tính công tác tháng đó
    if (m.participants && m.participants.length > 0) {
      m.participants.forEach((pName) => {
        if (!pName) return;
        if (!statsMap[pName]) {
          statsMap[pName] = createEmptyStat(pName);
        }
        seenInMonth.add(pName);
      });
    }

    const activeCountInMonth = seenInMonth.size;
    const avgInMonth = activeCountInMonth > 0 ? mShifts / activeCountInMonth : 0;

    monthMeta[m.id] = {
      totalShifts: mShifts,
      activeCount: activeCountInMonth,
      avg: Math.round(avgInMonth * 10) / 10,
      rawAvg: avgInMonth,
    };

    seenInMonth.forEach((n) => {
      if (!statsMap[n]) return;
      statsMap[n].monthsActive++;
      if (m.availability && m.availability[n]) {
        const availSet = new Set(m.availability[n]);
        let personExpected = 0;
        let personDays = 0;
        m.days.forEach((d) => {
          if (!availSet.has(d.date)) return;
          personDays++;
          const openShifts = d.shifts.filter((c) => !c?.locked).length;
          let presentCount = 0;
          seenInMonth.forEach((member) => {
            const memberAvail = m.availability?.[member];
            if (!memberAvail || memberAvail.includes(d.date)) {
              presentCount++;
            }
          });
          if (presentCount > 0) {
            personExpected += openShifts / presentCount;
          }
        });
        statsMap[n].activeDays += personDays;
        statsMap[n].expected += personExpected;
      } else if (m.availability) {
        // Người có mặt đủ mọi ngày trong tháng có người vắng một số ngày
        let personExpected = 0;
        m.days.forEach((d) => {
          const openShifts = d.shifts.filter((c) => !c?.locked).length;
          let presentCount = 0;
          seenInMonth.forEach((member) => {
            const memberAvail = m.availability?.[member];
            if (!memberAvail || memberAvail.includes(d.date)) {
              presentCount++;
            }
          });
          if (presentCount > 0) {
            personExpected += openShifts / presentCount;
          }
        });
        statsMap[n].activeDays += m.days.length;
        statsMap[n].expected += personExpected;
      } else {
        statsMap[n].activeDays += m.days.length;
        statsMap[n].expected += avgInMonth;
      }
    });
  });

  const rows = Object.values(statsMap);
  const activeRows = rows.filter((r) => r.total > 0);
  const totalActivePersonMonths = activeRows.reduce((s, r) => s + r.monthsActive, 0);
  const globalAvgPerMonth =
    totalActivePersonMonths > 0
      ? Math.round((totalShifts / totalActivePersonMonths) * 10) / 10
      : 0;

  rows.forEach((r) => {
    r.expectedRounded = Math.round(r.expected * 10) / 10;
    r.avgPerMonth =
      r.monthsActive > 0 ? Math.round((r.total / r.monthsActive) * 10) / 10 : 0;
    r.diffExpected = Math.round((r.total - r.expected) * 10) / 10;
    r.ratePct = r.expected > 0 ? Math.round((r.total / r.expected) * 1000) / 10 : 0;
    r.heSo = r.expected > 0 ? Math.round((r.total / r.expected) * 100) / 100 : 0;
    r.latePct = r.total > 0 ? Math.round((r.late / r.total) * 1000) / 10 : 0;

    if (r.total === 0) {
      r.level = 'Không CT';
      r.levelCode = 'none';
    } else if (r.ratePct >= 108 && r.diffExpected >= 0.8) {
      r.level = 'Nhiều';
      r.levelCode = 'high';
    } else if (r.ratePct <= 92 && r.diffExpected <= -0.8) {
      r.level = 'Ít';
      r.levelCode = 'low';
    } else {
      r.level = 'Đều';
      r.levelCode = 'mid';
    }
  });

  const maxRateRow = activeRows.reduce<FairnessStat | null>(
    (b, r) => (!b || r.ratePct > b.ratePct ? r : b),
    null
  );
  const minRateRow = activeRows.reduce<FairnessStat | null>(
    (b, r) => (!b || r.ratePct < b.ratePct ? r : b),
    null
  );

  return {
    rows,
    activeRows,
    inactiveRows: rows.filter((r) => r.total === 0),
    monthMeta,
    activeCount: activeRows.length,
    totalDays,
    totalShifts,
    totalFriDays,
    totalSatDays,
    globalAvgPerMonth,
    maxRateRow,
    minRateRow,
  };
}

export function sortStatRows(rows: FairnessStat[], sortBy: SortByOption): FairnessStat[] {
  const copy = [...rows];
  switch (sortBy) {
    case 'rate_asc':
      return copy.sort((a, b) => a.ratePct - b.ratePct || a.total - b.total);
    case 'total_desc':
      return copy.sort((a, b) => b.total - a.total || b.ratePct - a.ratePct);
    case 'late_desc':
      return copy.sort((a, b) => b.late - a.late || b.total - a.total);
    case 'frisat_desc':
      return copy.sort((a, b) => b.friSat - a.friSat || b.total - a.total);
    case 'name_asc':
      return copy.sort((a, b) => a.name.localeCompare(b.name, 'vi'));
    case 'rate_desc':
    default:
      return copy.sort(
        (a, b) =>
          b.ratePct - a.ratePct || b.total - a.total || a.name.localeCompare(b.name, 'vi')
      );
  }
}
