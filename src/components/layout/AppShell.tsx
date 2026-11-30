import React from 'react';
import { TopAppBar } from './TopAppBar';
import { LiquidBottomNav } from './LiquidBottomNav';
import { Toast } from './Toast';

interface AppShellProps {
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({ children }) => {
  return (
    <div className="min-h-[100dvh] bg-[#E9EBEF] flex justify-center">
      <div className="w-full max-w-[540px] min-h-[100dvh] bg-[#F6F6F8] shadow-xl relative flex flex-col">
        <TopAppBar />
        <Toast />
        <main
          style={{
            paddingTop: 'calc(60px + var(--safe-top))',
            paddingBottom: 'calc(96px + var(--safe-bottom))',
          }}
          className="flex-1"
        >
          {children}
        </main>
        <LiquidBottomNav />
      </div>
    </div>
  );
};
