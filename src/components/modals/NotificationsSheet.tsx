import React from 'react';
import { Bell, CheckCheck, Trash2, X } from 'lucide-react';
import { useDutyStore } from '../../store/useDutyStore';

function formatNotifTime(iso: string): string {
  try {
    const d = new Date(iso);
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const mi = String(d.getMinutes()).padStart(2, '0');
    return `${hh}:${mi} • ${dd}/${mm}`;
  } catch {
    return '';
  }
}

export const NotificationsSheet: React.FC = () => {
  const activeModal = useDutyStore((s) => s.activeModal);
  const closeModal = useDutyStore((s) => s.closeModal);
  const notifications = useDutyStore((s) => s.notifications);
  const markNotificationRead = useDutyStore((s) => s.markNotificationRead);
  const markAllNotificationsRead = useDutyStore((s) => s.markAllNotificationsRead);
  const clearNotifications = useDutyStore((s) => s.clearNotifications);

  if (activeModal !== 'notifications') return null;

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div
      onClick={closeModal}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-[2px] overscroll-contain"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[540px] bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[82vh] flex flex-col overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-200"
      >
        <div className="px-4 py-3.5 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-rose-50 text-[#FF1744] flex items-center justify-center">
              <Bell className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-[#111318]">
                Thông báo lịch gác
              </h3>
              <p className="text-[11px] text-slate-500">
                {unreadCount > 0
                  ? `${unreadCount} thông báo chưa đọc`
                  : 'Tất cả đã đọc'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={closeModal}
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {notifications.length > 0 && (
          <div className="px-4 py-2 bg-slate-50 border-b border-slate-100 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={markAllNotificationsRead}
              disabled={unreadCount === 0}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-[#10B981] disabled:opacity-40"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              <span>Đọc tất cả</span>
            </button>
            <button
              type="button"
              onClick={clearNotifications}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-rose-600"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Xóa hết</span>
            </button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto overscroll-contain p-3 space-y-2">
          {notifications.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                <Bell className="w-6 h-6" />
              </div>
              <p className="text-xs font-bold text-slate-600">
                Chưa có thông báo mới
              </p>
              <p className="text-[11px] text-slate-400 px-6">
                Khi Admin thêm hoặc thay đổi ca gác của bạn, thông báo sẽ hiện tại đây.
              </p>
            </div>
          ) : (
            notifications.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (!item.read) markNotificationRead(item.id);
                }}
                className={`w-full text-left rounded-2xl p-3 border transition-colors ${
                  !item.read
                    ? 'bg-rose-50/80 border-rose-200 shadow-xs'
                    : 'bg-white border-slate-100 opacity-75 hover:opacity-100'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    {!item.read && (
                      <span className="w-2 h-2 rounded-full bg-[#FF1744] shrink-0" />
                    )}
                    <span
                      className={`text-xs truncate ${
                        !item.read
                          ? 'font-extrabold text-[#111318]'
                          : 'font-semibold text-slate-600'
                      }`}
                    >
                      {item.title}
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-400 shrink-0">
                    {formatNotifTime(item.createdAt)}
                  </span>
                </div>
                <p
                  className={`mt-1 text-[11px] leading-relaxed ${
                    !item.read
                      ? 'font-semibold text-slate-800'
                      : 'font-normal text-slate-500'
                  }`}
                >
                  {item.body}
                </p>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
