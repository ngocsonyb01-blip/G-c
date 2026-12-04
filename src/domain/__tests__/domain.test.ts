import { describe, expect, it } from 'vitest';
import { SCHEDULES_2026_SEED } from '../../data/schedules2026.seed';
import { PERSONNEL_SEED } from '../../data/personnel.seed';
import { formatShortVNDate, formatVNDate, isFriOrSat } from '../date.utils';
import { generateShiftConfigs, normalizeShiftLabel } from '../shift.utils';
import { computeFairnessStats } from '../fairness.engine';
import { formatShortNameFromFull } from '../personnel.utils';
import { buildFairDays, buildRotatingDays, countShiftsByPerson } from '../scheduler.engine';
import {
  estimateNextMonthForecast,
  findHomeDutyCards,
  findUpcomingDutyDay,
  getPersonLookupData,
} from '../stats.engine';
import { diffUserSchedule } from '../../services/notification.service';

describe('Domain Engines - 2026 Duty Schedule', () => {
  it('chuẩn hóa nhãn ca 17.45->18-20 và 04.00-05.45->04-06', () => {
    expect(normalizeShiftLabel('17.45-20.00')).toBe('18-20');
    expect(normalizeShiftLabel('04.00-05.45')).toBe('04-06');
    expect(formatVNDate('2026-12-13')).toBe('13/12/2026');
    expect(formatShortVNDate('2026-12-13')).toBe('13/12');
    expect(isFriOrSat('2026-12-18')).toBe(true); // Thứ 6
    expect(isFriOrSat('2026-12-19')).toBe(true); // Thứ 7
    expect(isFriOrSat('2026-12-13')).toBe(false); // Chủ nhật
  });

  it('kiểm tra 12 tháng seed 2026 khớp tổng số đêm & ca', () => {
    const stats = computeFairnessStats(SCHEDULES_2026_SEED, PERSONNEL_SEED);
    expect(SCHEDULES_2026_SEED.length).toBe(12);
    expect(stats.totalDays).toBe(78);
    expect(stats.totalShifts).toBe(78 * 6 - 3);
    // T12 có 7 đêm (ngày 19/12 chỉ gác đến 00:00 -> 39 ca)
    const t12 = SCHEDULES_2026_SEED[11];
    expect(t12.days.length).toBe(7);
    const t12Counts = countShiftsByPerson(t12.days);
    Object.values(t12Counts).forEach((cnt) => {
      expect(cnt).toBeGreaterThanOrEqual(3);
      expect(cnt).toBeLessThanOrEqual(6);
    });
  });

  it('người không trực tháng nào không bị cộng định mức tháng đó', () => {
    const stats = computeFairnessStats(SCHEDULES_2026_SEED, PERSONNEL_SEED);
    const bac = stats.rows.find((r) => r.name === 'Bắc');
    expect(bac).toBeDefined();
    expect(bac!.monthsActive).toBe(4);
    expect(bac!.heSo).toBeGreaterThan(0.8);
    expect(bac!.heSo).toBeLessThan(1.3);
  });

  it('tự cắt đều chia đều tuyệt đối 4-5 ca/người cho toàn bộ quân số (kể cả T6/T7)', () => {
    const pool = ['Sơn Tk', 'Quân', 'Bắc', 'Tuấn', 'Tùng Th', 'Tú', 'Sơn Th', 'Tùng Ts', 'Tùng Tđ'];
    const days = buildFairDays(pool, '2027-01-14', 7, SCHEDULES_2026_SEED, PERSONNEL_SEED);
    expect(days.length).toBe(7);

    days.forEach((d) => {
      const names = d.shifts.map((s) => s.assigned);
      expect(new Set(names).size).toBe(6);
    });

    const counts = countShiftsByPerson(days);
    pool.forEach((name) => {
      expect(counts[name]).toBeGreaterThanOrEqual(4);
      expect(counts[name]).toBeLessThanOrEqual(5);
    });
  });

  it('tra cứu cá nhân phân biệt Trực chính, Gác thay, Nhờ gác', () => {
    const lookup = getPersonLookupData(SCHEDULES_2026_SEED, 'Sơn Tk', PERSONNEL_SEED);
    expect(lookup.stat).not.toBeNull();
    expect(lookup.directCount).toBeGreaterThan(0);
    expect(lookup.coverCount).toBeGreaterThan(0);
    expect(lookup.delegatedCount).toBeGreaterThan(0);
  });

  it('danh sách participants của tháng là cơ sở tính tháng công tác & giữ dữ liệu cũ khi xóa tên', () => {
    const customSheet = {
      id: 'T01_2027',
      monthNum: 1,
      year: 2027,
      name: 'Tháng 01/2027',
      shortName: 'T01',
      participants: ['Quân', 'Bắc', 'Tuấn', 'Tú', 'Sơn Tk', 'Sơn Th', 'Tùng Th'],
      days: [
        {
          date: '2027-01-15',
          shifts: [
            { assigned: 'Quân', actual: 'Quân' },
            { assigned: 'Bắc', actual: 'Bắc' },
            { assigned: 'Tuấn', actual: 'Tuấn' },
            { assigned: 'Tú', actual: 'Tú' },
            { assigned: 'Sơn Tk', actual: 'Sơn Tk' },
            { assigned: 'Sơn Th', actual: 'Sơn Th' },
          ],
        },
      ],
    };
    const stats = computeFairnessStats([customSheet], []);
    const tungTh = stats.rows.find((r) => r.name === 'Tùng Th');
    expect(tungTh).toBeDefined();
    expect(tungTh!.monthsActive).toBe(1);
    expect(stats.monthMeta['T01_2027'].activeCount).toBe(7);

    const reducedPersonnel = PERSONNEL_SEED.filter((p) => p.name !== 'Bắc');
    const histStats = computeFairnessStats(SCHEDULES_2026_SEED, reducedPersonnel);
    const bacHist = histStats.rows.find((r) => r.name === 'Bắc');
    expect(bacHist).toBeDefined();
    expect(bacHist!.total).toBeGreaterThan(0);
  });

  it('findUpcomingDutyDay trả về upcoming (xanh) trước ngày trực và today (đỏ) đúng ngày trực', () => {
    const before = findUpcomingDutyDay(SCHEDULES_2026_SEED, '2026-11-27');
    expect(before).not.toBeNull();
    expect(before!.day.date).toBe('2026-12-13');
    expect(before!.status).toBe('upcoming');
    expect(before!.daysUntil).toBe(16);

    const onDay = findUpcomingDutyDay(SCHEDULES_2026_SEED, '2026-12-13');
    expect(onDay).not.toBeNull();
    expect(onDay!.day.date).toBe('2026-12-13');
    expect(onDay!.status).toBe('today');
    expect(onDay!.daysUntil).toBe(0);

    const homeCards = findHomeDutyCards(SCHEDULES_2026_SEED, '2026-12-13');
    expect(homeCards.length).toBe(2);
    expect(homeCards[0].day.date).toBe('2026-12-13');
    expect(homeCards[0].status).toBe('today');
    expect(homeCards[1].day.date).toBe('2026-12-14');
    expect(homeCards[1].status).toBe('upcoming');
    expect(homeCards[1].daysUntil).toBe(1);
  });

  it('gộp Sơn Ts -> Sơn Th, P. Thắng -> Thắng và Tùng Tk -> Tùng Tđ trong dữ liệu gốc 2026', () => {
    const names = PERSONNEL_SEED.map((p) => p.name);
    expect(names).not.toContain('Sơn Ts');
    expect(names).not.toContain('P. Thắng');
    expect(names).not.toContain('Tùng Tk');
    expect(names).toContain('Sơn Th');
    expect(names).toContain('Thắng');
    expect(names).toContain('Tùng Tđ');
  });

  it('formatShortNameFromFull chuyển Nguyễn Văn Bắc thành N.V.Bắc', () => {
    expect(formatShortNameFromFull('Nguyễn Văn Bắc')).toBe('N.V.Bắc');
    expect(formatShortNameFromFull('Đoàn Ngọc Sơn')).toBe('Đ.N.Sơn');
    expect(formatShortNameFromFull('Phạm Minh Tùng')).toBe('P.M.Tùng');
    expect(formatShortNameFromFull('Quân')).toBe('Quân');
  });

  it('tự cắt đều bỏ qua các ca đã khóa (ví dụ 19/12 khóa 3 ca khuya -> tổng 39 ca)', () => {
    const t12 = SCHEDULES_2026_SEED[11];
    const pool = ['Tùng Th', 'Tuấn', 'Sơn Tk', 'Bắc', 'Quân', 'Sơn Th', 'Tùng Tđ', 'Tùng Ts', 'Tú'];
    const days = buildFairDays(
      pool,
      t12.days[0].date,
      t12.days.length,
      SCHEDULES_2026_SEED.slice(0, 11),
      PERSONNEL_SEED,
      t12.days
    );
    const counts = countShiftsByPerson(days);
    const total = Object.values(counts).reduce((a, b) => a + b, 0);
    expect(total).toBe(39);
    expect(days[6].shifts[3].locked).toBe(true);
    expect(days[6].shifts[4].locked).toBe(true);
    expect(days[6].shifts[5].locked).toBe(true);
    pool.forEach((name) => {
      expect(counts[name]).toBeGreaterThanOrEqual(4);
      expect(counts[name]).toBeLessThanOrEqual(5);
    });
  });

  it('cắt đều & xoay vòng ưu tiên người hệ số lũy kế thấp gác 5 ca, người hệ số cao gác 4 ca', () => {
    const t12 = SCHEDULES_2026_SEED[11];
    const pool = ['Tùng Th', 'Tuấn', 'Sơn Tk', 'Bắc', 'Quân', 'Sơn Th', 'Tùng Tđ', 'Tùng Ts', 'Tú'];
    const baseStats = computeFairnessStats(SCHEDULES_2026_SEED.slice(0, 11), PERSONNEL_SEED);
    const tungTs = baseStats.rows.find((r) => r.name === 'Tùng Ts');
    expect(tungTs!.heSo).toBeGreaterThan(1.1);

    const fairDays = buildFairDays(
      pool,
      t12.days[0].date,
      t12.days.length,
      SCHEDULES_2026_SEED.slice(0, 11),
      PERSONNEL_SEED,
      t12.days
    );
    const fairCounts = countShiftsByPerson(fairDays);
    expect(fairCounts['Tùng Ts']).toBe(4);

    const rotDays = buildRotatingDays(
      pool,
      t12.days[0].date,
      t12.days.length,
      SCHEDULES_2026_SEED.slice(0, 11),
      PERSONNEL_SEED,
      t12.days
    );
    const rotCounts = countShiftsByPerson(rotDays);
    expect(rotCounts['Tùng Ts']).toBe(4);
  });

  it('trong cùng 1 tháng (7 đêm, 9 người), không lặp lại cùng khung giờ ca (vd 02-04) cho cùng 1 người', () => {
    const pool = ['Sơn Tk', 'Quân', 'Bắc', 'Tuấn', 'Tùng Th', 'Tú', 'Sơn Th', 'Tùng Ts', 'Tùng Tđ'];
    const fairDays = buildFairDays(pool, '2027-02-14', 7, SCHEDULES_2026_SEED, PERSONNEL_SEED);
    const rotDays = buildRotatingDays(pool, '2027-02-14', 7, SCHEDULES_2026_SEED, PERSONNEL_SEED);

    [fairDays, rotDays].forEach((days) => {
      const seenPerPerson: Record<string, Set<number>> = {};
      days.forEach((d) => {
        d.shifts.forEach((cell, sIdx) => {
          if (!cell.assigned) return;
          if (!seenPerPerson[cell.assigned]) seenPerPerson[cell.assigned] = new Set();
          expect(seenPerPerson[cell.assigned].has(sIdx)).toBe(false);
          seenPerPerson[cell.assigned].add(sIdx);
        });
      });
    });
  });

  it('diffUserSchedule chỉ báo thông báo cho người có ca trực mới hoặc bị thay đổi', () => {
    const base = SCHEDULES_2026_SEED.slice(0, 1);
    const updated = JSON.parse(JSON.stringify(base));
    updated[0].days[0].shifts[0].assigned = 'Quân';
    updated[0].days[0].shifts[0].actual = 'Quân';

    const oldPerson = base[0].days[0].shifts[0].assigned;
    const diffQuan = diffUserSchedule(base, updated, 'Quân');
    const diffOld = diffUserSchedule(base, updated, oldPerson);
    const diffOther = diffUserSchedule(base, updated, 'Tú');

    expect(diffQuan.added.length + diffQuan.changed.length).toBeGreaterThan(0);
    expect(diffOld.removed.length + diffOld.changed.length).toBeGreaterThan(0);
    expect(diffOther.added.length + diffOther.changed.length + diffOther.removed.length).toBe(0);
  });

  it('cắt gác & tính hệ số theo số ngày có mặt từng người (đi sớm hoặc nghỉ giữa kỳ)', () => {
    const pool = ['Sơn Tk', 'Quân', 'Bắc', 'Tuấn', 'Tùng Th', 'Tú', 'Sơn Th', 'Tùng Ts', 'Tùng Tđ'];
    const availability: Record<string, string[]> = {
      'Sơn Tk': ['2027-03-14', '2027-03-15', '2027-03-16'],
      'Quân': ['2027-03-14', '2027-03-15', '2027-03-19', '2027-03-20'],
    };

    const fairDays = buildFairDays(
      pool,
      '2027-03-14',
      7,
      SCHEDULES_2026_SEED,
      PERSONNEL_SEED,
      undefined,
      availability
    );
    const rotDays = buildRotatingDays(
      pool,
      '2027-03-14',
      7,
      SCHEDULES_2026_SEED,
      PERSONNEL_SEED,
      undefined,
      availability
    );

    [fairDays, rotDays].forEach((days) => {
      days.forEach((d) => {
        const names = d.shifts.map((c) => c.assigned);
        expect(new Set(names).size).toBe(6);
        if (!availability['Sơn Tk'].includes(d.date)) {
          expect(names).not.toContain('Sơn Tk');
        }
        if (!availability['Quân'].includes(d.date)) {
          expect(names).not.toContain('Quân');
        }
      });

      const counts = countShiftsByPerson(days);
      expect(counts['Sơn Tk']).toBeGreaterThanOrEqual(1);
      expect(counts['Sơn Tk']).toBeLessThanOrEqual(3);
      expect(counts['Quân']).toBeGreaterThanOrEqual(2);
      expect(counts['Quân']).toBeLessThanOrEqual(4);
    });

    const stats = computeFairnessStats(
      [
        {
          id: 'T03_2027',
          monthNum: 3,
          year: 2027,
          name: 'Tháng 03/2027',
          shortName: 'T03',
          participants: pool,
          availability,
          days: fairDays,
        },
      ],
      PERSONNEL_SEED
    );
    const sonStat = stats.rows.find((r) => r.name === 'Sơn Tk');
    const bacStat = stats.rows.find((r) => r.name === 'Bắc');
    expect(sonStat!.expected).toBeLessThan(bacStat!.expected);
  });

  it('generateShiftConfigs & buildFairDays hỗ trợ chọn ngày cách quãng và khung giờ ca tùy chỉnh', () => {
    const customShifts = generateShiftConfigs('19:00', '05:00', 150);
    expect(customShifts.length).toBe(4);
    expect(customShifts.map((s) => s.label)).toEqual([
      '19-21.30',
      '21.30-00',
      '00-02.30',
      '02.30-05',
    ]);

    const pool = ['Sơn Tk', 'Quân', 'Bắc', 'Tuấn', 'Tùng Th', 'Tú'];
    const customDates = ['2027-04-02', '2027-04-04', '2027-04-06', '2027-04-08'];
    const days = buildFairDays(
      pool,
      customDates[0],
      customDates.length,
      SCHEDULES_2026_SEED,
      PERSONNEL_SEED,
      undefined,
      undefined,
      customDates,
      customShifts
    );
    expect(days.map((d) => d.date)).toEqual(customDates);
    days.forEach((d) => {
      expect(d.shifts.length).toBe(4);
      expect(new Set(d.shifts.map((c) => c.assigned)).size).toBe(4);
    });
  });

  it('ước tính ca gác tháng tới trả về tổng % ngày thường + cuối tuần = 100%, miễn T6/T7 và nghỉ trực hoạt động đúng', () => {
    const activeTarget = PERSONNEL_SEED.find((p) => p.active && !p.exemptFriSat)!;
    const exemptSeed = PERSONNEL_SEED.map((p, idx) =>
      idx === 0 ? { ...p, active: true, exemptFriSat: true } : p
    );
    const inactiveSeed = PERSONNEL_SEED.map((p, idx) =>
      idx === 0 ? { ...p, active: false } : p
    );

    const activeFc = estimateNextMonthForecast(
      SCHEDULES_2026_SEED,
      PERSONNEL_SEED,
      activeTarget.name
    );
    expect(activeFc.nextMonthLabel).toBe('Tháng 01/2027');
    expect(activeFc.estimatedShifts).toBeGreaterThanOrEqual(1);
    expect(activeFc.weekdayPct + activeFc.weekendPct).toBe(100);
    expect(activeFc.weekdayPct).toBeGreaterThan(0);
    expect(activeFc.weekendPct).toBeGreaterThan(0);

    const exemptFc = estimateNextMonthForecast(
      SCHEDULES_2026_SEED,
      exemptSeed,
      exemptSeed[0].name
    );
    expect(exemptFc.weekdayPct).toBe(100);
    expect(exemptFc.weekendPct).toBe(0);

    const inactiveFc = estimateNextMonthForecast(
      SCHEDULES_2026_SEED,
      inactiveSeed,
      inactiveSeed[0].name
    );
    expect(inactiveFc.isActive).toBe(false);
    expect(inactiveFc.estimatedShifts).toBe(0);

    // Người hệ số thấp hơn phải có ước tính >= người hệ số cao hơn trong tháng tới
    const stats = computeFairnessStats(SCHEDULES_2026_SEED, PERSONNEL_SEED);
    const activeRows = stats.rows.filter((r) => {
      const p = PERSONNEL_SEED.find((x) => x.name === r.name);
      return Boolean(p?.active) && r.total > 0;
    });
    const lowestRow = activeRows.reduce((min, r) => (r.heSo < min.heSo ? r : min), activeRows[0]);
    const highestRow = activeRows.reduce((max, r) => (r.heSo > max.heSo ? r : max), activeRows[0]);
    const lowFc = estimateNextMonthForecast(SCHEDULES_2026_SEED, PERSONNEL_SEED, lowestRow.name);
    const highFc = estimateNextMonthForecast(SCHEDULES_2026_SEED, PERSONNEL_SEED, highestRow.name);
    expect(lowFc.estimatedShifts).toBeGreaterThanOrEqual(highFc.estimatedShifts);
  });
});
