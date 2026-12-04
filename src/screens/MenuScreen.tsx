import React, { useMemo } from 'react';
import {
  CalendarDays,
  CalendarPlus,
  ChevronRight,
  Clock,
  Layers,
  Sparkles,
  Users,
} from 'lucide-react';
import { SHIFTS } from '../data/constants';
import { formatShortVNDate, formatVNDate, getDayInfo, toISODate } from '../domain/date.utils';
import { getPersonName, isSwappedCell } from '../domain/shift.utils';
import { findHomeDutyCards, getAllTimeStats, getMonthStats } from '../domain/stats.engine';
import { useDutyStore } from '../store/useDutyStore';

export const MenuScreen: React.FC = () => {
  const sheets = useDutyStore((s) => s.sheets);
  const personnel = useDutyStore((s) => s.personnel);
  const activeSheetId = useDutyStore((s) => s.activeSheetId);
  const isAdmin = useDutyStore((s) => s.isAdmin);
  const currentUser = useDutyStore((s) => s.currentUser);
  const authUser = useDutyStore((s) => s.authUser);
  const units = useDutyStore((s) => s.units);
  const activeUnitId = useDutyStore((s) => s.activeUnitId);
  const setActiveTab = useDutyStore((s) => s.setActiveTab);
  const setActiveSheet = useDutyStore((s) => s.setActiveSheet);
  const openModal = useDutyStore((s) => s.openModal);

  const activeUnit = units.find((u) => u.unitId === activeUnitId) || null;

  const stats = useMemo(
    () => getAllTimeStats(sheets, personnel),
    [sheets, personnel]
  );

  const homeCards = useMemo(() => findHomeDutyCards(sheets), [sheets]);

  const activeSheet =
    sheets.find((m) => m.id === activeSheetId) || sheets[sheets.length - 1];

  const heroSheet = homeCards[0]?.sheet || activeSheet;
  const heroStats = useMemo(
    () => (heroSheet ? getMonthStats(heroSheet, personnel) : null),
    [heroSheet, personnel]
  );
  const heroMeta = heroSheet ? heroStats?.monthMeta[heroSheet.id] : undefined;

  const myMonthSummary = useMemo(() => {
    if (!currentUser || !heroSheet) return null;
    const myShifts: { date: string; dayShort: string; shiftLabel: string; period: 'early' | 'late' }[] = [];
    heroSheet.days.forEach((d) => {
      const dInfo = getDayInfo(d.date);
      d.shifts.forEach((cell, sIdx) => {
        if (cell?.locked) return;
        const n = getPersonName(cell);
        if (n === currentUser.name) {
          const shiftMeta = heroSheet.shiftConfigs?.[sIdx] || SHIFTS[sIdx];
          if (!shiftMeta) return;
          myShifts.push({
            date: d.date,
            dayShort: dInfo.short,
            shiftLabel: shiftMeta.label,
            period: shiftMeta.period,
          });
        }
      });
    });

    const todayIso = toISODate(new Date());
    const nextShift =
      myShifts.find((s) => s.date >= todayIso) || myShifts[0] || null;
    const earlyCount = myShifts.filter((s) => s.period === 'early').length;
    const lateCount = myShifts.filter((s) => s.period === 'late').length;

    return {
      total: myShifts.length,
      earlyCount,
      lateCount,
      nextShift,
    };
  }, [currentUser, heroSheet]);

  return (
    <div className="screen-enter">
      {/* Red Hero: Thông tin cá nhân lên trên + Thông số tháng hạ xuống dưới */}
      <div className="bg-[#FF1744] text-white px-4 pt-1 pb-7 rounded-b-[28px] shadow-md space-y-2.5">
        {/* 1. Thông tin sơ bộ của người dùng đang đăng nhập */}
        {currentUser && myMonthSummary ? (
          <div className="bg-white text-slate-800 rounded-2xl p-3.5 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#10B981]">
                  Lịch của bạn • {heroSheet?.name}
                </div>
                <div className="text-sm font-black text-slate-900 truncate mt-0.5">
                  {currentUser.fullName}
                </div>
              </div>
              <div className="text-right shrink-0 bg-[#FF1744]/10 px-2.5 py-1 rounded-xl">
                <span className="text-lg font-black text-[#FF1744] tabular-nums">
                  {myMonthSummary.total}
                </span>
                <span className="text-[11px] font-bold text-[#FF1744] ml-1">ca</span>
              </div>
            </div>

            <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-600">
              <span>
                Sớm <strong className="text-slate-900">{myMonthSummary.earlyCount}</strong> • Khuya{' '}
                <strong className="text-slate-900">{myMonthSummary.lateCount}</strong>
              </span>
              {myMonthSummary.nextShift ? (
                <span className="font-bold text-[#10B981]">
                  Gần nhất: {myMonthSummary.nextShift.dayShort}{' '}
                  {formatShortVNDate(myMonthSummary.nextShift.date)} ({myMonthSummary.nextShift.shiftLabel})
                </span>
              ) : (
                <span className="text-slate-400">Chưa có ca tháng này</span>
              )}
            </div>

            {authUser && activeUnit && activeUnit.isGuest && (
              <button
                type="button"
                onClick={() => openModal('memberIdentity')}
                className="mt-2 w-full py-1.5 px-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-[11px] font-bold text-center transition-colors"
              >
                Chế độ Khách • Chờ Quản trị viên thêm tên (hoặc bấm chọn lại)
              </button>
            )}

            {authUser && activeUnit && !activeUnit.linkedPersonName && !activeUnit.isGuest && (
              <button
                type="button"
                onClick={() => openModal('memberIdentity')}
                className="mt-2 w-full py-1.5 px-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-[11px] font-bold text-center transition-colors"
              >
                Chưa gắn tên quân số trong nhóm • Bấm để chọn tên hoặc Khách
              </button>
            )}
          </div>
        ) : (
          <div className="bg-white/15 border border-white/20 rounded-2xl px-3.5 py-2.5 text-xs font-semibold text-white/90 text-center">
            Đăng nhập bằng mã số để xem nhanh số ca trực của bạn trong tháng
          </div>
        )}

        {/* 2. Thông số chung của tháng hiện tại (hạ xuống dưới) */}
        <div className="bg-black/15 border border-white/15 rounded-2xl p-3">
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="bg-black/15 rounded-xl py-1.5 px-1">
              <div className="text-base font-black tabular-nums">
                {heroSheet ? heroSheet.days.length : 0}
              </div>
              <div className="text-[10px] font-semibold text-white/85">
                Đêm ({heroSheet?.shortName || '—'})
              </div>
            </div>
            <div className="bg-black/15 rounded-xl py-1.5 px-1">
              <div className="text-base font-black tabular-nums">
                {heroStats?.totalShifts || 0}
              </div>
              <div className="text-[10px] font-semibold text-white/85">Tổng ca</div>
            </div>
            <div className="bg-black/15 rounded-xl py-1.5 px-1">
              <div className="text-base font-black tabular-nums">
                {heroMeta?.activeCount || 0}
              </div>
              <div className="text-[10px] font-semibold text-white/85">Quân số CT</div>
            </div>
          </div>
        </div>
      </div>

      <div className="px-4 -mt-3.5 space-y-3.5">
        {/* Real-time Upcoming / Today & Tomorrow Duty Cards */}
        {homeCards.map((card) => {
          const isToday = card.status === 'today';
          const dInfo = getDayInfo(card.day.date);
          const badgeLabel = isToday
            ? 'Hôm nay trực gác'
            : card.status === 'upcoming'
            ? card.daysUntil === 1
              ? 'Ngày mai trực gác'
              : `Lịch gác sắp tới • Còn ${card.daysUntil} ngày`
            : 'Đêm gác gần nhất';

          return (
            <div
              key={`${card.sheet.id}-${card.day.date}`}
              className={`bg-white rounded-2xl border shadow-sm overflow-hidden ${
                isToday ? 'border-[#FF1744]/40' : 'border-emerald-200'
              }`}
            >
              <div
                className={`px-4 py-3 text-white flex items-center justify-between gap-2 ${
                  isToday ? 'bg-[#FF1744]' : 'bg-[#10B981]'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <Clock className="w-4 h-4 shrink-0" />
                    <span className="text-xs font-extrabold uppercase tracking-wider">
                      {badgeLabel}
                    </span>
                  </div>
                  <div className="text-base font-black mt-0.5">
                    {dInfo.short} • {formatVNDate(card.day.date)}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setActiveSheet(card.sheet.id);
                    setActiveTab('schedule');
                  }}
                  className="shrink-0 inline-flex items-center gap-0.5 px-2.5 py-1.5 rounded-xl bg-white/20 hover:bg-white/30 text-white text-[11px] font-bold transition-colors"
                >
                  <span>{card.sheet.shortName}</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="divide-y divide-slate-100">
                {SHIFTS.map((sh, sIdx) => {
                  const cell = card.day.shifts[sIdx];
                  const isLocked = Boolean(cell?.locked);
                  const personName = isLocked ? '' : getPersonName(cell);
                  const swapped = !isLocked && isSwappedCell(cell);
                  const isMine =
                    Boolean(currentUser?.name) && personName === currentUser?.name;

                  return (
                    <div
                      key={sh.id}
                      className={`px-4 py-2 flex items-center justify-between text-xs ${
                        isLocked ? 'bg-slate-50/70' : isMine ? 'bg-amber-50/90' : ''
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className="w-1.5 h-4 rounded-full shrink-0"
                          style={{ backgroundColor: isLocked ? '#CBD5E1' : sh.color }}
                        />
                        <span className="font-bold text-slate-500 w-11 tabular-nums">
                          {sh.label}
                        </span>
                        {isLocked ? (
                          <span className="text-xs font-bold text-slate-400">
                            🔒 Không trực
                          </span>
                        ) : (
                          <span
                            className={`text-sm font-extrabold ${
                              isMine
                                ? 'px-2 py-0.5 rounded-lg bg-amber-200/80 text-amber-950'
                                : isToday
                                ? 'text-[#FF1744]'
                                : 'text-slate-800'
                            }`}
                          >
                            {personName || '— Trống —'}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        {isMine && (
                          <span className="px-2 py-0.5 rounded-full bg-amber-200 text-amber-950 text-[10px] font-bold">
                            Ca của bạn
                          </span>
                        )}
                        {swapped && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-bold">
                            Thay {cell.assigned}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}

        {/* Quick access grid */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => setActiveTab('schedule')}
            className="bg-white rounded-2xl border border-slate-200 p-3.5 text-left shadow-xs hover:border-[#FF1744] transition-all"
          >
            <div className="w-9 h-9 rounded-xl bg-[#FF1744]/10 text-[#FF1744] flex items-center justify-center mb-2">
              <CalendarDays className="w-5 h-5" />
            </div>
            <div className="text-sm font-extrabold text-slate-800">Lịch gác tháng</div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              Đang mở: {activeSheet?.shortName} ({activeSheet?.days.length || 0} đêm)
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('stats')}
            className="bg-white rounded-2xl border border-slate-200 p-3.5 text-left shadow-xs hover:border-[#10B981] transition-all"
          >
            <div className="w-9 h-9 rounded-xl bg-[#10B981] text-white flex items-center justify-center mb-2">
              <Layers className="w-5 h-5" />
            </div>
            <div className="text-sm font-extrabold text-slate-800">Thống kê &amp; Hệ số</div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              TB {stats.globalAvgPerMonth} ca/tháng CT
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('lookup')}
            className="col-span-2 bg-white rounded-2xl border border-slate-200 p-3.5 text-left shadow-xs hover:border-[#10B981] transition-all flex items-center gap-3"
          >
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-extrabold text-slate-800">Trợ lý &amp; Biên chế</div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Ước tính ca gác tháng tới • Biên chế {personnel.length} quân số
              </div>
            </div>
          </button>
        </div>

        {/* Admin quick shortcuts */}
        {isAdmin && (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => openModal('newSheet')}
              className="p-3 rounded-2xl bg-white hover:bg-slate-50 border border-slate-200 flex items-center gap-2 text-xs font-bold text-slate-800 shadow-xs"
            >
              <CalendarPlus className="w-4 h-4 text-[#FF1744]" />
              Thêm tháng mới
            </button>
            <button
              type="button"
              onClick={() => openModal('personnel')}
              className="p-3 rounded-2xl bg-white hover:bg-slate-50 border border-slate-200 flex items-center gap-2 text-xs font-bold text-slate-800 shadow-xs"
            >
              <Users className="w-4 h-4 text-[#10B981]" />
              Quản lý nhân sự
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
