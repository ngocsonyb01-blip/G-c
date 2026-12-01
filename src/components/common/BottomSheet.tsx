import React, { useEffect, useRef, useState } from 'react';

interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  maxWidthClass?: string;
  headerClassName?: string;
  children: React.ReactNode;
}

export const BottomSheet: React.FC<BottomSheetProps> = ({
  open,
  onClose,
  title,
  subtitle,
  maxWidthClass = 'max-w-[520px]',
  headerClassName = 'bg-[#10B981] text-white',
  children,
}) => {
  const [dragY, setDragY] = useState(0);
  const startYRef = useRef<number | null>(null);
  const isDraggingRef = useRef(false);

  useEffect(() => {
    if (!open) {
      setDragY(0);
      startYRef.current = null;
      isDraggingRef.current = false;
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Không bắt drag nếu người dùng bấm vào nút X bên trong header
    if ((e.target as HTMLElement).closest('button')) return;
    startYRef.current = e.clientY;
    isDraggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current || startYRef.current === null) return;
    const delta = e.clientY - startYRef.current;
    setDragY(delta > 0 ? delta : 0);
  };

  const handlePointerUp = () => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    startYRef.current = null;
    if (dragY > 80) {
      setDragY(0);
      onClose();
    } else {
      setDragY(0);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/50 backdrop-blur-[2px] backdrop-animate p-2.5 sm:p-3 safe-bottom overscroll-contain"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          transform: dragY > 0 ? `translateY(${dragY}px)` : undefined,
          transition: isDraggingRef.current ? 'none' : 'transform 0.22s ease-out',
        }}
        className={`w-full ${maxWidthClass} bg-white rounded-[24px] shadow-2xl overflow-hidden sheet-animate max-h-[86vh] flex flex-col`}
      >
        {/* Drag handle & header (vuốt kéo xuống để đóng) */}
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="touch-none select-none cursor-grab active:cursor-grabbing shrink-0"
        >
          <div className="bg-white pt-2.5 pb-1.5 flex justify-center">
            <div className="w-10 h-1 rounded-full bg-slate-300" />
          </div>

          {title && (
            <div
              className={`${headerClassName} px-5 py-3.5 flex items-center justify-between`}
            >
              <div className="min-w-0">
                <h3 className="font-bold text-sm truncate">{title}</h3>
                {subtitle && (
                  <p className="text-[11px] opacity-85 truncate mt-0.5">{subtitle}</p>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Đóng"
                className="w-7 h-7 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-xs font-bold transition-colors shrink-0 ml-2 cursor-pointer"
              >
                ✕
              </button>
            </div>
          )}
        </div>

        <div className="overflow-y-auto overscroll-contain flex-1">{children}</div>
      </div>
    </div>
  );
};
