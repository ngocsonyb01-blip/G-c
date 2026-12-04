import React, { useEffect, useRef, useState } from 'react';
import { CalendarDays, Layers, LayoutGrid, Sparkles } from 'lucide-react';
import { useDutyStore } from '../../store/useDutyStore';
import { NavTabId } from '../../types/duty.types';

interface NavItem {
  id: NavTabId;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'menu', label: 'Trang chủ', Icon: LayoutGrid },
  { id: 'schedule', label: 'Lịch gác', Icon: CalendarDays },
  { id: 'stats', label: 'Thống kê', Icon: Layers },
  { id: 'lookup', label: 'Trợ lý', Icon: Sparkles },
];

export const LiquidBottomNav: React.FC = () => {
  const activeTab = useDutyStore((s) => s.activeTab);
  const setActiveTab = useDutyStore((s) => s.setActiveTab);

  const activeIdx = Math.max(
    0,
    NAV_ITEMS.findIndex((t) => t.id === activeTab)
  );

  // 60fps spring interpolation for the SVG curve center X (in 400-unit viewBox)
  const targetX = activeIdx * 100 + 50;
  const [curveX, setCurveX] = useState(targetX);
  const currentRef = useRef(targetX);
  const velocityRef = useRef(0);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const stiffness = 0.1;
    const damping = 0.78;

    const tick = () => {
      const diff = targetX - currentRef.current;
      velocityRef.current = (velocityRef.current + diff * stiffness) * damping;
      currentRef.current += velocityRef.current;

      if (Math.abs(diff) < 0.15 && Math.abs(velocityRef.current) < 0.15) {
        currentRef.current = targetX;
        velocityRef.current = 0;
        setCurveX(targetX);
        return;
      }

      setCurveX(currentRef.current);
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [targetX]);

  // SVG path with smooth Bezier notch centered at curveX (viewBox 400 x 62)
  const w = 400;
  const h = 62;
  const notchHalf = 36;
  const notchDepth = 34;
  const x0 = curveX - notchHalf;
  const x1 = curveX + notchHalf;
  const leftJoin = Math.max(14, x0 - 12);
  const rightJoin = Math.min(w - 14, x1 + 12);
  const dPath = `
    M 0,14
    Q 0,0 14,0
    L ${leftJoin},0
    C ${Math.max(14, x0 + 2)},0 ${x0 + 10},${notchDepth} ${curveX},${notchDepth}
    C ${x1 - 10},${notchDepth} ${Math.min(w - 14, x1 - 2)},0 ${rightJoin},0
    L ${w - 14},0
    Q ${w},0 ${w},14
    L ${w},${h}
    L 0,${h}
    Z
  `;

  return (
    <nav
      aria-label="Điều hướng chính"
      className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[540px] z-40 safe-bottom pointer-events-none"
    >
      <div className="relative h-[82px] flex items-end pointer-events-auto">
        {/* SVG curved background */}
        <svg
          viewBox={`0 0 ${w} ${h}`}
          preserveAspectRatio="none"
          className="absolute inset-x-0 bottom-0 w-full h-[62px] drop-shadow-[0_-6px_18px_rgba(16,185,129,0.18)]"
        >
          <path d={dPath} fill="#10B981" />
        </svg>

        {/* Floating red active indicator bubble */}
        <div
          className="absolute top-[2px] w-[46px] h-[46px] rounded-full bg-[#FF1744] shadow-[0_6px_16px_rgba(255,23,68,0.45)] pointer-events-none"
          style={{
            left: `calc(${(curveX / w) * 100}% - 23px)`,
          }}
        />

        {/* 4 tab buttons */}
        <div className="relative z-10 w-full h-[62px] grid grid-cols-4 items-center">
          {NAV_ITEMS.map((item) => {
            const isActive = item.id === activeTab;
            const Icon = item.Icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className="flex flex-col items-center justify-end pb-2 h-full focus:outline-none group"
              >
                <div
                  className={`flex items-center justify-center transition-transform duration-500 ${
                    isActive
                      ? '-translate-y-[29px] text-white'
                      : 'mb-1 text-white/85 group-hover:text-white'
                  }`}
                >
                  <div className={isActive ? 'icon-spring-pop' : ''}>
                    <Icon className="w-5 h-5" />
                  </div>
                </div>
                <span
                  className={`text-[10px] font-bold tracking-tight leading-none transition-colors duration-300 ${
                    isActive
                      ? 'text-white'
                      : 'text-white/85 group-hover:text-white'
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );
};
