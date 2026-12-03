import React, { useMemo } from 'react';
import { AlertTriangle } from 'lucide-react';
import { ModeBanner } from '../components/schedule/ModeBanner';
import { MonthCalendarView } from '../components/schedule/MonthCalendarView';
import { MonthMatrixTable } from '../components/schedule/MonthMatrixTable';
import { NightCard } from '../components/schedule/NightCard';
import { StatsDetailList } from '../components/stats/StatsDetailList';
import { formatVNDate } from '../domain/date.utils';
import { sortStatRows } from '../domain/fairness.engine';
import { getNextMonthInfo } from '../domain/scheduler.engine';
import { getCumulativeStatsUpTo, getMonthStats } from '../domain/stats.engine';
import { useDutyStore } from '../store/useDutyStore';

export const ScheduleScreen: React.FC = () => {
  const sheets = useDutyStore((s) => s.sheets);
  const activeSheetId = useDutyStore((s) => s.activeSheetId);
  const personnel = useDutyStore((s) => s.personnel);
  const isAdmin = useDutyStore((s) => s.isAdmin);
  const currentUser = useDutyStore((s) => s.currentUser);
  const quickEditMode = useDutyStore((s) => s.quickEditMode);
  const scheduleViewMode = useDutyStore((s) => s.scheduleViewMode);
  const setScheduleViewMode = useDutyStore((s) => s.setScheduleViewMode);
  const toggleQuickEditMode = useDutyStore((s) => s.toggleQuickEditMode);
  const openModal = useDutyStore((s) => s.openModal);
  const autoFillCurrentSheet = useDutyStore((s) => s.autoFillCurrentSheet);
  const rotateCurrentSheet = useDutyStore((s) => s.rotateCurrentSheet);
  const autoFillSingleDay = useDutyStore((s) => s.autoFillSingleDay);
  const deleteDay = useDutyStore((s) => s.deleteDay);
  const deleteCurrentSheet = useDutyStore((s) => s.deleteCurrentSheet);
  const quickInlineChange = useDutyStore((s) => s.quickInlineChange);
  const showToast = useDutyStore((s) => s.showToast);
  const openConfirm = useDutyStore((s) => s.openConfirm);

  const nextInfo = useMemo(() => getNextMonthInfo(sheets), [sheets]);
  const nextMonthLabel = `T${String(nextInfo.monthNum).padStart(2, '0')}/${nextInfo.year}`;

  const sheet = useMemo(
    () => sheets.find((m) => m.id === activeSheetId) || sheets[sheets.length - 1],
    [sheets, activeSheetId]
  );

  const monthStats = useMemo(
    () => (sheet ? getMonthStats(sheet, personnel) : null),
    [sheet, personnel]
  );

  const cumStats = useMemo(
    () => (sheet ? getCumulativeStatsUpTo(sheets, sheet.id, personnel) : null),
    [sheets, sheet, personnel]
  );

  if (!sheet || !monthStats || !cumStats) {
    return (
      <div className="p-6 text-center text-xs text-slate-500">
        Chưa có dữ liệu lịch gác.
      </div>
    );
  }

  const mMeta = monthStats.monthMeta[sheet.id] || {
    totalShifts: 0,
    activeCount: 0,
    avg: 0,
  };
  const mActiveRows = sortStatRows(monthStats.activeRows, 'total_desc');
  const cumActiveRows = sortStatRows(cumStats.activeRows, 'rate_desc');

  // Chia nhóm Lũy kế: Nhóm đang tham gia tháng này lên trên, nhóm nghỉ tháng này xuống dưới
  const thisMonthNames = new Set(mActiveRows.map((r) => r.name));
  if (sheet.participants) {
    sheet.participants.forEach((n) => thisMonthNames.add(n));
  }
  const cumParticipating = cumActiveRows.filter((r) => thisMonthNames.has(r.name));
  const cumResting = cumActiveRows.filter((r) => !thisMonthNames.has(r.name));
  const cumSections = [
    { title: `Đang tham gia ${sheet.shortName}`, rows: cumParticipating },
    { title: `Nghỉ / Không gác ${sheet.shortName}`, rows: cumResting },
  ];

  const todayIso = useMemo(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }, []);

  const isPastSheet =
    sheet.days.length > 0 && sheet.days.every((d) => d.date < todayIso);

  const runWithPastCheck = (
    dayDate: string | undefined,
    title: string,
    normalMessage: string | null,
    actionLabel: string,
    tone: 'primary' | 'warning' | 'danger',
    onConfirm: () => void
  ) => {
    if (isAdmin && dayDate && dayDate < todayIso) {
      openConfirm({
        title: 'Cảnh báo sửa lịch đã qua',
        message: `Ngày ${formatVNDate(dayDate)} là lịch gác ĐÃ QUA!\n\nBạn có chắc chắn muốn ${actionLabel} không?`,
        confirmLabel: 'Tiếp tục',
        tone: 'warning',
        onConfirm,
      });
      return;
    }
    if (isAdmin && !dayDate && isPastSheet) {
      openConfirm({
        title: 'Cảnh báo sửa lịch đã qua',
        message: `${sheet.name} là lịch gác ĐÃ QUA!\n\nBạn có chắc chắn muốn ${actionLabel} không?`,
        confirmLabel: 'Tiếp tục',
        tone: 'warning',
        onConfirm,
      });
      return;
    }
    if (normalMessage) {
      openConfirm({
        title,
        message: normalMessage,
        confirmLabel: tone === 'danger' ? 'Xóa' : 'Xác nhận',
        tone,
        onConfirm,
      });
      return;
    }
    onConfirm();
  };

  const handleEditCell = (dayIdx: number, shiftIdx: number) => {
    const targetDay = sheet.days[dayIdx];
    runWithPastCheck(
      targetDay?.date,
      'Chỉnh sửa ca gác',
      null,
      'chỉnh sửa ca gác này',
      'warning',
      () => openModal('editCell', { monthId: sheet.id, dayIdx, shiftIdx })
    );
  };

  return (
    <div className="p-4 space-y-4 screen-enter">
      {isAdmin && isPastSheet && (
        <div className="rounded-2xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 flex items-center gap-2.5 text-amber-900">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
          <p className="text-[11px] font-semibold leading-snug">
            Đang xem lịch đã qua (<strong>{sheet.name}</strong>). Mọi thao tác chỉnh sửa sẽ hiển thị cảnh báo xác nhận.
          </p>
        </div>
      )}

      {/* Mode & actions banner */}
      <ModeBanner
        isAdmin={isAdmin}
        quickEditMode={quickEditMode}
        viewMode={scheduleViewMode}
        canDeleteSheet={sheets.length > 1}
        nextMonthLabel={nextMonthLabel}
        participantCount={
          sheet.participants && sheet.participants.length > 0
            ? sheet.participants.length
            : mMeta.activeCount
        }
        onChangeViewMode={setScheduleViewMode}
        onToggleQuickEdit={toggleQuickEditMode}
        onAutoFillSheet={() => {
          runWithPastCheck(
            undefined,
            'Tự cắt đều lịch gác',
            `Tự cắt đều ${sheet.days.length} đêm cho ${sheet.name}?`,
            `tự cắt đều lại toàn bộ ${sheet.name}`,
            'primary',
            () => autoFillCurrentSheet(sheet.id)
          );
        }}
        onRotateSheet={() => {
          runWithPastCheck(
            undefined,
            'Xếp xoay vòng lịch gác',
            `Xếp xoay vòng ${sheet.days.length} đêm cho ${sheet.name}?`,
            `xếp xoay vòng lại toàn bộ ${sheet.name}`,
            'primary',
            () => rotateCurrentSheet(sheet.id)
          );
        }}
        onAddDate={() => {
          runWithPastCheck(
            undefined,
            'Thêm ngày gác',
            null,
            `thêm ngày gác vào ${sheet.name}`,
            'warning',
            () => openModal('addDate')
          );
        }}
        onChangeDates={() => {
          runWithPastCheck(
            undefined,
            'Đổi ngày gác',
            null,
            `đổi ngày gác của ${sheet.name}`,
            'warning',
            () => openModal('changeDates')
          );
        }}
        onAddNextMonth={() => {
          if (!isAdmin) {
            if (useDutyStore.getState().authUser) {
              showToast('Chỉ Admin đơn vị mới có quyền thêm lịch tháng mới!', 'warning');
              return;
            }
            showToast('Đăng nhập Admin để thêm lịch tháng mới!', 'warning');
            openModal('adminLogin');
            return;
          }
          openModal('newSheet');
        }}
        onEditParticipants={() => {
          runWithPastCheck(
            undefined,
            'Sửa quân số tháng',
            null,
            `sửa quân số công tác của ${sheet.name}`,
            'warning',
            () => openModal('monthParticipants')
          );
        }}
        onDeleteSheet={() => {
          runWithPastCheck(
            undefined,
            `Xóa ${sheet.name}`,
            `Bạn có chắc chắn muốn xóa toàn bộ ${sheet.name}?`,
            `xóa toàn bộ ${sheet.name}`,
            'danger',
            () => deleteCurrentSheet(sheet.id)
          );
        }}
      />

      {/* Quick month summary strip */}
      <div className="bg-white rounded-2xl border border-slate-200 px-3.5 py-2.5 flex items-center justify-between text-xs shadow-xs">
        <span className="font-bold text-[#111318]">
          {sheet.days.length} đêm • {mMeta.totalShifts} ca
        </span>
        <span className="font-semibold text-slate-500">
          Quân số CT: <strong className="text-[#111318]">{mMeta.activeCount}</strong> • ĐM:{' '}
          <strong className="text-[#FF1744]">{mMeta.avg}</strong> ca
        </span>
      </div>

      {/* Main view mode: Bảng -> Thẻ đêm -> Lịch tháng */}
      {scheduleViewMode === 'matrix' && (
        <MonthMatrixTable
          sheet={sheet}
          personnel={personnel}
          isAdmin={isAdmin}
          quickEditMode={quickEditMode}
          highlightName={currentUser?.name}
          onEditCell={handleEditCell}
          onQuickInlineChange={(dIdx, sIdx, newName) => {
            const targetDay = sheet.days[dIdx];
            runWithPastCheck(
              targetDay?.date,
              'Đổi người gác',
              null,
              'đổi người gác trực tiếp',
              'warning',
              () => quickInlineChange(sheet.id, dIdx, sIdx, newName)
            );
          }}
        />
      )}

      {scheduleViewMode === 'cards' && (
        <div className="space-y-3">
          {sheet.days.map((day, dayIdx) => (
            <NightCard
              key={day.date}
              day={day}
              dayIdx={dayIdx}
              shiftConfigs={sheet.shiftConfigs}
              isAdmin={isAdmin}
              highlightName={currentUser?.name}
              onEditCell={handleEditCell}
              onAutoFillDay={(dIdx) => {
                const targetDay = sheet.days[dIdx];
                runWithPastCheck(
                  targetDay?.date,
                  'Tự cắt đều ngày gác',
                  null,
                  'tự cắt đều lại ngày gác này',
                  'warning',
                  () => autoFillSingleDay(sheet.id, dIdx)
                );
              }}
              onDeleteDay={(dIdx) => {
                const targetDay = sheet.days[dIdx];
                runWithPastCheck(
                  targetDay?.date,
                  'Xóa đêm gác',
                  'Bạn có chắc chắn muốn xóa đêm gác này?',
                  'xóa ngày gác này',
                  'danger',
                  () => deleteDay(sheet.id, dIdx)
                );
              }}
            />
          ))}
        </div>
      )}

      {scheduleViewMode === 'calendar' && (
        <MonthCalendarView
          sheet={sheet}
          isAdmin={isAdmin}
          highlightName={currentUser?.name}
          onEditCell={handleEditCell}
        />
      )}

      {/* End-of-month statistics */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-xs font-extrabold text-[#111318] uppercase tracking-wider">
            Thống kê riêng {sheet.shortName}
          </h3>
          <span className="text-[11px] font-bold text-[#FF1744]">
            Định mức: {mMeta.avg} ca
          </span>
        </div>
        <StatsDetailList
          rows={mActiveRows}
          personnel={personnel}
          showMonthsActive={false}
        />
        {monthStats.inactiveRows.length > 0 && (
          <div className="px-3.5 py-2.5 bg-slate-50 border-t border-slate-200 text-[11px] text-slate-500">
            Không công tác ({monthStats.inactiveRows.length}):{' '}
            <span className="font-semibold text-slate-700">
              {monthStats.inactiveRows.map((r) => r.name).join(', ')}
            </span>
          </div>
        )}
      </div>

      {/* Cumulative statistics up to this month */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-4 py-3 bg-[#10B981] text-white flex items-center justify-between">
          <h3 className="text-xs font-extrabold uppercase tracking-wider">
            Lũy kế đến hết {sheet.shortName}
          </h3>
          <span className="text-[11px] font-semibold text-emerald-50">
            {cumStats.totalShifts} ca • TB {cumStats.globalAvgPerMonth}/tháng
          </span>
        </div>
        <StatsDetailList
          rows={cumActiveRows}
          sections={cumSections}
          personnel={personnel}
          showMonthsActive={true}
        />
      </div>
    </div>
  );
};
