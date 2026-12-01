import React from 'react';
import {
  CalendarPlus,
  CalendarRange,
  Check,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  Users,
  Zap,
} from 'lucide-react';
import { ScheduleViewMode } from '../../types/duty.types';

interface ModeBannerProps {
  isAdmin: boolean;
  quickEditMode: boolean;
  viewMode: ScheduleViewMode;
  canDeleteSheet: boolean;
  nextMonthLabel: string;
  participantCount: number;
  onChangeViewMode: (mode: ScheduleViewMode) => void;
  onToggleQuickEdit: () => void;
  onAutoFillSheet: () => void;
  onRotateSheet: () => void;
  onAddDate: () => void;
  onChangeDates: () => void;
  onAddNextMonth: () => void;
  onEditParticipants: () => void;
  onDeleteSheet: () => void;
}

export const ModeBanner: React.FC<ModeBannerProps> = ({
  isAdmin,
  quickEditMode,
  viewMode,
  canDeleteSheet,
  nextMonthLabel,
  participantCount,
  onChangeViewMode,
  onToggleQuickEdit,
  onAutoFillSheet,
  onRotateSheet,
  onAddDate,
  onChangeDates,
  onAddNextMonth,
  onEditParticipants,
  onDeleteSheet,
}) => {
  return (
    <div className="space-y-2">
      {/* View Mode switcher */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-1.5 shadow-xs flex items-center justify-center">
        <div className="w-full grid grid-cols-3 bg-slate-100 p-0.5 rounded-xl">
          {(
            [
              { id: 'matrix', label: 'Bảng' },
              { id: 'cards', label: 'Thẻ đêm' },
              { id: 'calendar', label: 'Lịch tháng' },
            ] as const
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onChangeViewMode(m.id)}
              className={`py-1.5 rounded-[10px] text-xs font-bold transition-all ${
                viewMode === m.id
                  ? 'bg-[#10B981] text-white shadow-xs'
                  : 'text-slate-600 hover:text-[#059669]'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {/* Admin-only icon-only toolbar */}
      {isAdmin && (
        <div className="bg-white rounded-2xl border border-slate-200/90 p-1.5 shadow-xs flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onAddNextMonth}
              title={`Thêm lịch ${nextMonthLabel}`}
              aria-label={`Thêm lịch ${nextMonthLabel}`}
              className="w-9 h-9 rounded-xl bg-[#FF1744] text-white flex items-center justify-center shadow-xs hover:bg-[#D5002F] transition-colors"
            >
              <CalendarPlus className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onAutoFillSheet}
              title="Tự cắt đều"
              aria-label="Tự cắt đều"
              className="w-9 h-9 rounded-xl bg-[#10B981] text-white flex items-center justify-center shadow-xs hover:bg-[#059669] transition-colors"
            >
              <Zap className="w-4 h-4 text-amber-200" />
            </button>

            <button
              type="button"
              onClick={onRotateSheet}
              title="Xếp xoay vòng"
              aria-label="Xếp xoay vòng"
              className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center hover:bg-emerald-100 transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onAddDate}
              title="Thêm đêm gác"
              aria-label="Thêm đêm gác"
              className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center hover:bg-emerald-100 transition-colors"
            >
              <Plus className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onChangeDates}
              title="Đổi ngày gác"
              aria-label="Đổi ngày gác"
              className="w-9 h-9 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 flex items-center justify-center hover:bg-slate-100 transition-colors"
            >
              <CalendarRange className="w-4 h-4 text-[#FF1744]" />
            </button>

            <button
              type="button"
              onClick={onEditParticipants}
              title={`Quân số tháng (${participantCount})`}
              aria-label={`Quân số tháng (${participantCount})`}
              className="relative w-9 h-9 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 flex items-center justify-center hover:bg-slate-100 transition-colors"
            >
              <Users className="w-4 h-4 text-[#10B981]" />
              <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#10B981] text-white text-[9px] font-black flex items-center justify-center">
                {participantCount}
              </span>
            </button>

            {viewMode === 'matrix' && (
              <button
                type="button"
                onClick={onToggleQuickEdit}
                title={quickEditMode ? 'Tắt sửa nhanh' : 'Bật sửa nhanh'}
                aria-label={quickEditMode ? 'Tắt sửa nhanh' : 'Bật sửa nhanh'}
                className={`w-9 h-9 rounded-xl border flex items-center justify-center transition-colors ${
                  quickEditMode
                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {quickEditMode ? (
                  <Check className="w-4 h-4" />
                ) : (
                  <Pencil className="w-4 h-4" />
                )}
              </button>
            )}
          </div>

          {canDeleteSheet && (
            <button
              type="button"
              onClick={onDeleteSheet}
              title="Xóa tháng này"
              aria-label="Xóa tháng này"
              className="w-9 h-9 rounded-xl border border-rose-200 bg-rose-50 text-[#FF1744] flex items-center justify-center hover:bg-rose-100 transition-colors shrink-0"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      )}
    </div>
  );
};
