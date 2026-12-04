import React from 'react';

export const VIRTUAL_AVATAR_COUNT = 12;

function hashSeed(seed: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function getVirtualAvatarIndex(seed: string): number {
  const clean = seed.trim() || 'gac-default';
  return hashSeed(clean) % VIRTUAL_AVATAR_COUNT;
}

interface VirtualAvatarProps {
  seed: string;
  alt?: string;
  className?: string;
}

const BACKGROUNDS: readonly [string, string][] = [
  ['#FFEDD5', '#FB923C'], // 0 Fox
  ['#FEF3C7', '#D97706'], // 1 Bear
  ['#EDE9FE', '#8B5CF6'], // 2 Owl
  ['#FEF9C3', '#EAB308'], // 3 Cat
  ['#D1FAE5', '#10B981'], // 4 Panda
  ['#E0E7FF', '#4F46E5'], // 5 Wolf
  ['#FFEDD5', '#EA580C'], // 6 Tiger
  ['#FCE7F3', '#EC4899'], // 7 Rabbit
  ['#E0F2FE', '#0284C7'], // 8 Dog
  ['#FEF3C7', '#F59E0B'], // 9 Lion
  ['#CCFBF1', '#0D9488'], // 10 Penguin
  ['#DBEAFE', '#2563EB'], // 11 Robot
];

function renderAvatarCharacter(idx: number): React.ReactNode {
  switch (idx) {
    case 0: // Fox
      return (
        <>
          <polygon points="14,12 25,24 12,30" fill="#EA580C" />
          <polygon points="50,12 39,24 52,30" fill="#EA580C" />
          <polygon points="16,15 23,23 15,27" fill="#FED7AA" />
          <polygon points="48,15 41,23 49,27" fill="#FED7AA" />
          <circle cx="32" cy="36" r="17" fill="#F97316" />
          <path d="M16 37 Q32 49 48 37 Q46 53 32 54 Q18 53 16 37 Z" fill="#FFF7ED" />
          <circle cx="25" cy="34" r="2.5" fill="#1E293B" />
          <circle cx="39" cy="34" r="2.5" fill="#1E293B" />
          <ellipse cx="32" cy="41" rx="3" ry="2.2" fill="#1E293B" />
          <path d="M29 45 Q32 48 35 45" stroke="#1E293B" strokeWidth="2" fill="none" strokeLinecap="round" />
        </>
      );
    case 1: // Bear
      return (
        <>
          <circle cx="17" cy="20" r="7" fill="#92400E" />
          <circle cx="47" cy="20" r="7" fill="#92400E" />
          <circle cx="17" cy="20" r="3.5" fill="#FDE68A" />
          <circle cx="47" cy="20" r="3.5" fill="#FDE68A" />
          <circle cx="32" cy="36" r="18" fill="#B45309" />
          <ellipse cx="32" cy="41" rx="8.5" ry="7" fill="#FDE68A" />
          <circle cx="25" cy="33" r="2.5" fill="#1E293B" />
          <circle cx="39" cy="33" r="2.5" fill="#1E293B" />
          <ellipse cx="32" cy="38.5" rx="3" ry="2.2" fill="#451A03" />
          <path d="M29 43 Q32 46 35 43" stroke="#451A03" strokeWidth="2" fill="none" strokeLinecap="round" />
        </>
      );
    case 2: // Owl
      return (
        <>
          <polygon points="15,15 24,22 18,27" fill="#5B21B6" />
          <polygon points="49,15 40,22 46,27" fill="#5B21B6" />
          <circle cx="32" cy="36" r="17" fill="#7C3AED" />
          <circle cx="24.5" cy="33" r="7.5" fill="#FFFFFF" />
          <circle cx="39.5" cy="33" r="7.5" fill="#FFFFFF" />
          <circle cx="24.5" cy="33" r="3.2" fill="#1E1B4B" />
          <circle cx="39.5" cy="33" r="3.2" fill="#1E1B4B" />
          <circle cx="25.5" cy="32" r="1" fill="#FFFFFF" />
          <circle cx="40.5" cy="32" r="1" fill="#FFFFFF" />
          <polygon points="29,39 35,39 32,45" fill="#F59E0B" />
        </>
      );
    case 3: // Cat
      return (
        <>
          <polygon points="15,13 26,24 14,31" fill="#CA8A04" />
          <polygon points="49,13 38,24 50,31" fill="#CA8A04" />
          <polygon points="17,16 24,24 17,28" fill="#FBCFE8" />
          <polygon points="47,16 40,24 47,28" fill="#FBCFE8" />
          <circle cx="32" cy="36" r="17" fill="#FACC15" />
          <ellipse cx="32" cy="42" rx="7" ry="5.5" fill="#FEFCE8" />
          <circle cx="25" cy="34" r="2.4" fill="#1E293B" />
          <circle cx="39" cy="34" r="2.4" fill="#1E293B" />
          <polygon points="30,39 34,39 32,42" fill="#EC4899" />
          <path d="M12 37 L20 38 M12 41 L20 41 M52 37 L44 38 M52 41 L44 41" stroke="#A16207" strokeWidth="1.6" strokeLinecap="round" />
        </>
      );
    case 4: // Panda
      return (
        <>
          <circle cx="17" cy="20" r="6.5" fill="#0F172A" />
          <circle cx="47" cy="20" r="6.5" fill="#0F172A" />
          <circle cx="32" cy="36" r="18" fill="#FFFFFF" />
          <ellipse cx="24" cy="34" rx="5" ry="6" transform="rotate(-15 24 34)" fill="#0F172A" />
          <ellipse cx="40" cy="34" rx="5" ry="6" transform="rotate(15 40 34)" fill="#0F172A" />
          <circle cx="24.5" cy="33.5" r="1.8" fill="#FFFFFF" />
          <circle cx="39.5" cy="33.5" r="1.8" fill="#FFFFFF" />
          <ellipse cx="32" cy="41" rx="3" ry="2" fill="#0F172A" />
          <path d="M29 45 Q32 48 35 45" stroke="#0F172A" strokeWidth="1.8" fill="none" strokeLinecap="round" />
        </>
      );
    case 5: // Wolf
      return (
        <>
          <polygon points="15,11 26,23 13,30" fill="#334155" />
          <polygon points="49,11 38,23 51,30" fill="#334155" />
          <circle cx="32" cy="36" r="17" fill="#475569" />
          <path d="M18 35 Q32 30 46 35 Q45 51 32 53 Q19 51 18 35 Z" fill="#E2E8F0" />
          <circle cx="25" cy="33" r="2.4" fill="#0F172A" />
          <circle cx="39" cy="33" r="2.4" fill="#0F172A" />
          <circle cx="25" cy="33" r="0.9" fill="#38BDF8" />
          <circle cx="39" cy="33" r="0.9" fill="#38BDF8" />
          <polygon points="29,40 35,40 32,44" fill="#0F172A" />
        </>
      );
    case 6: // Tiger
      return (
        <>
          <circle cx="17" cy="21" r="6" fill="#EA580C" />
          <circle cx="47" cy="21" r="6" fill="#EA580C" />
          <circle cx="32" cy="36" r="17.5" fill="#F97316" />
          <path d="M32 19 V26 M26 21 L29 25 M38 21 L35 25" stroke="#1E293B" strokeWidth="2.4" strokeLinecap="round" />
          <ellipse cx="32" cy="42" rx="7.5" ry="6" fill="#FFF7ED" />
          <circle cx="24.5" cy="34" r="2.4" fill="#1E293B" />
          <circle cx="39.5" cy="34" r="2.4" fill="#1E293B" />
          <polygon points="29.5,39 34.5,39 32,42" fill="#EC4899" />
          <path d="M29 45 Q32 47 35 45" stroke="#1E293B" strokeWidth="1.8" fill="none" strokeLinecap="round" />
        </>
      );
    case 7: // Rabbit
      return (
        <>
          <ellipse cx="23" cy="18" rx="4.8" ry="13" fill="#FFFFFF" />
          <ellipse cx="41" cy="18" rx="4.8" ry="13" fill="#FFFFFF" />
          <ellipse cx="23" cy="18" rx="2.4" ry="8.5" fill="#F9A8D4" />
          <ellipse cx="41" cy="18" rx="2.4" ry="8.5" fill="#F9A8D4" />
          <circle cx="32" cy="39" r="16.5" fill="#FFFFFF" />
          <circle cx="22.5" cy="41" r="3" fill="#FBCFE8" />
          <circle cx="41.5" cy="41" r="3" fill="#FBCFE8" />
          <circle cx="25.5" cy="37" r="2.3" fill="#1E293B" />
          <circle cx="38.5" cy="37" r="2.3" fill="#1E293B" />
          <ellipse cx="32" cy="41.5" rx="2.3" ry="1.6" fill="#EC4899" />
          <path d="M29.5 45 Q32 47.5 34.5 45" stroke="#1E293B" strokeWidth="1.7" fill="none" strokeLinecap="round" />
        </>
      );
    case 8: // Dog
      return (
        <>
          <ellipse cx="15" cy="33" rx="5.5" ry="11" transform="rotate(14 15 33)" fill="#92400E" />
          <ellipse cx="49" cy="33" rx="5.5" ry="11" transform="rotate(-14 49 33)" fill="#92400E" />
          <circle cx="32" cy="35" r="16.5" fill="#FBBF24" />
          <circle cx="24.5" cy="33" r="5" fill="#B45309" />
          <ellipse cx="32" cy="41" rx="8" ry="6.5" fill="#FEF3C7" />
          <circle cx="24.5" cy="33" r="2.3" fill="#1E293B" />
          <circle cx="39.5" cy="33" r="2.3" fill="#1E293B" />
          <ellipse cx="32" cy="39" rx="3.2" ry="2.3" fill="#1E293B" />
          <path d="M29 44 Q32 47 35 44" stroke="#1E293B" strokeWidth="1.8" fill="none" strokeLinecap="round" />
        </>
      );
    case 9: // Lion
      return (
        <>
          <circle cx="32" cy="35" r="21" fill="#B45309" />
          <circle cx="19" cy="23" r="5" fill="#D97706" />
          <circle cx="45" cy="23" r="5" fill="#D97706" />
          <circle cx="32" cy="36" r="14.5" fill="#FBBF24" />
          <ellipse cx="32" cy="41" rx="6.5" ry="5" fill="#FEF3C7" />
          <circle cx="26.5" cy="34" r="2.2" fill="#1E293B" />
          <circle cx="37.5" cy="34" r="2.2" fill="#1E293B" />
          <polygon points="29.5,38.5 34.5,38.5 32,41.5" fill="#78350F" />
          <path d="M29.5 44 Q32 46 34.5 44" stroke="#78350F" strokeWidth="1.8" fill="none" strokeLinecap="round" />
        </>
      );
    case 10: // Penguin
      return (
        <>
          <circle cx="32" cy="36" r="18" fill="#1E293B" />
          <path d="M19 36 C19 25 26 24 32 30 C38 24 45 25 45 36 C45 47 39 52 32 52 C25 52 19 47 19 36 Z" fill="#FFFFFF" />
          <circle cx="25.5" cy="34" r="2.3" fill="#0F172A" />
          <circle cx="38.5" cy="34" r="2.3" fill="#0F172A" />
          <circle cx="21.5" cy="38.5" r="2.5" fill="#FBCFE8" />
          <circle cx="42.5" cy="38.5" r="2.5" fill="#FBCFE8" />
          <polygon points="28.5,38 35.5,38 32,43" fill="#F59E0B" />
        </>
      );
    default: // 11 Robot
      return (
        <>
          <line x1="32" y1="12" x2="32" y2="20" stroke="#1E40AF" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="32" cy="11" r="3" fill="#F43F5E" />
          <rect x="15" y="20" width="34" height="28" rx="9" fill="#3B82F6" />
          <rect x="20" y="26" width="24" height="11" rx="5" fill="#0F172A" />
          <circle cx="26.5" cy="31.5" r="2.6" fill="#38BDF8" />
          <circle cx="37.5" cy="31.5" r="2.6" fill="#38BDF8" />
          <rect x="23" y="41" width="18" height="3.5" rx="1.75" fill="#DBEAFE" />
        </>
      );
  }
}

export const VirtualAvatar: React.FC<VirtualAvatarProps> = ({
  seed,
  alt = 'Avatar',
  className = 'w-10 h-10',
}) => {
  const idx = getVirtualAvatarIndex(seed);
  const [fromColor, toColor] = BACKGROUNDS[idx];
  const gradId = `va-bg-${idx}`;

  return (
    <div
      role="img"
      aria-label={alt}
      className={`rounded-full overflow-hidden select-none pointer-events-none ${className}`}
    >
      <svg viewBox="0 0 64 64" className="w-full h-full block" aria-hidden="true">
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={fromColor} />
            <stop offset="100%" stopColor={toColor} />
          </linearGradient>
        </defs>
        <rect width="64" height="64" fill={`url(#${gradId})`} />
        {renderAvatarCharacter(idx)}
      </svg>
    </div>
  );
};
