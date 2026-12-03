import React, { useRef } from 'react';
import {
  Building2,
  CalendarPlus,
  Download,
  KeyRound,
  LogOut,
  Upload,
  Users,
} from 'lucide-react';
import { useDutyStore } from '../../store/useDutyStore';
import { BottomSheet } from '../common/BottomSheet';

export const AdminMenuSheet: React.FC = () => {
  const activeModal = useDutyStore((s) => s.activeModal);
  const closeModal = useDutyStore((s) => s.closeModal);
  const openModal = useDutyStore((s) => s.openModal);
  const authUser = useDutyStore((s) => s.authUser);
  const units = useDutyStore((s) => s.units);
  const activeUnitId = useDutyStore((s) => s.activeUnitId);
  const logoutAdmin = useDutyStore((s) => s.logoutAdmin);
  const getBackupJSON = useDutyStore((s) => s.getBackupJSON);
  const importBackupJSON = useDutyStore((s) => s.importBackupJSON);
  const showToast = useDutyStore((s) => s.showToast);
  const personnelCount = useDutyStore((s) => s.personnel.length);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleExport = () => {
    const json = getBackupJSON();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `du-lieu-cat-gac-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Đã xuất file sao lưu dữ liệu (.json)', 'success');
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        importBackupJSON(reader.result);
      }
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  return (
    <BottomSheet
      open={activeModal === 'adminMenu'}
      onClose={closeModal}
      title="Quản trị Admin"
      subtitle="Đang mở khóa toàn quyền chỉnh sửa"
    >
      <div className="p-4 space-y-2">
        {authUser && (
          <button
            type="button"
            onClick={() => openModal('accountUnits')}
            className="w-full p-3.5 rounded-2xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 flex items-center gap-3 text-left transition-colors"
          >
            <div className="w-9 h-9 rounded-xl bg-[#10B981] text-white flex items-center justify-center shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-emerald-950 truncate">
                Nhóm gác, Mời thành viên &amp; Tài khoản
              </div>
              <div className="text-[11px] text-emerald-700 truncate">
                {(() => {
                  const active = units.find((u) => u.unitId === activeUnitId);
                  return active
                    ? `${active.unitName} • Mời qua Gmail / Mã định danh`
                    : 'Mời thành viên, gắn quân số, liên kết Google/Facebook';
                })()}
              </div>
            </div>
          </button>
        )}

        <button
          type="button"
          onClick={() => openModal('newSheet')}
          className="w-full p-3.5 rounded-2xl bg-slate-50 hover:bg-slate-100 border border-slate-200 flex items-center gap-3 text-left transition-colors"
        >
          <div className="w-9 h-9 rounded-xl bg-[#FF1744]/10 text-[#FF1744] flex items-center justify-center shrink-0">
            <CalendarPlus className="w-5 h-5" />
          </div>
          <div>
            <div className="text-sm font-bold text-slate-800">Thêm tháng mới</div>
            <div className="text-[11px] text-slate-500">
              Tạo sheet tháng mới tự cắt đều hoặc bảng trống
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => openModal('personnel')}
          className="w-full p-3.5 rounded-2xl bg-slate-50 hover:bg-slate-100 border border-slate-200 flex items-center gap-3 text-left transition-colors"
        >
          <div className="w-9 h-9 rounded-xl bg-[#10B981] text-white flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <div className="text-sm font-bold text-slate-800">
              Quản lý nhân sự ({personnelCount})
            </div>
            <div className="text-[11px] text-slate-500">
              Thêm, bật/tắt trực, miễn T6/T7, gộp tên trùng
            </div>
          </div>
        </button>

        {/* Backup & Restore for packaging / transferring */}
        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            onClick={handleExport}
            className="p-3 rounded-2xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 flex items-center gap-2 text-left transition-colors"
          >
            <Download className="w-4 h-4 text-[#10B981] shrink-0" />
            <div>
              <div className="text-xs font-bold text-emerald-950">Xuất dữ liệu</div>
              <div className="text-[10px] text-emerald-700">Lưu file .json</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="p-3 rounded-2xl bg-slate-50 hover:bg-slate-100 border border-slate-200 flex items-center gap-2 text-left transition-colors"
          >
            <Upload className="w-4 h-4 text-slate-700 shrink-0" />
            <div>
              <div className="text-xs font-bold text-slate-800">Nhập dữ liệu</div>
              <div className="text-[10px] text-slate-500">Nạp file .json</div>
            </div>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportFile}
            className="hidden"
          />
        </div>

        {!authUser && (
          <button
            type="button"
            onClick={() => openModal('changePass')}
            className="w-full p-3.5 rounded-2xl bg-slate-50 hover:bg-slate-100 border border-slate-200 flex items-center gap-3 text-left transition-colors"
          >
            <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-bold text-slate-800">Đổi mật khẩu Admin</div>
              <div className="text-[11px] text-slate-500">Cập nhật mã đăng nhập</div>
            </div>
          </button>
        )}

        <button
          type="button"
          onClick={logoutAdmin}
          className="w-full p-3.5 rounded-2xl bg-rose-50 hover:bg-rose-100 border border-rose-200 flex items-center gap-3 text-left transition-colors"
        >
          <div className="w-9 h-9 rounded-xl bg-[#FF1744] text-white flex items-center justify-center shrink-0">
            <LogOut className="w-5 h-5" />
          </div>
          <div>
            <div className="text-sm font-bold text-[#FF1744]">Đăng xuất Admin</div>
            <div className="text-[11px] text-rose-700">Chuyển về chế độ Chỉ xem an toàn</div>
          </div>
        </button>
      </div>
    </BottomSheet>
  );
};
