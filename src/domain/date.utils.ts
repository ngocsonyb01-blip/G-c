export interface DayInfo {
  short: 'CN' | 'T2' | 'T3' | 'T4' | 'T5' | 'T6' | 'T7';
  type: 'fri' | 'sat' | 'other';
  isWeekend: boolean;
  jsDay: number;
  badgeClass: string;
  colBg: string;
}

const DAY_MAP: Omit<DayInfo, 'jsDay'>[] = [
  {
    short: 'CN',
    type: 'other',
    isWeekend: false,
    badgeClass: 'bg-purple-100 text-purple-800 border-purple-200',
    colBg: 'bg-purple-50/40',
  },
  {
    short: 'T2',
    type: 'other',
    isWeekend: false,
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    colBg: '',
  },
  {
    short: 'T3',
    type: 'other',
    isWeekend: false,
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    colBg: '',
  },
  {
    short: 'T4',
    type: 'other',
    isWeekend: false,
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    colBg: '',
  },
  {
    short: 'T5',
    type: 'other',
    isWeekend: false,
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    colBg: '',
  },
  {
    short: 'T6',
    type: 'fri',
    isWeekend: true,
    badgeClass: 'bg-amber-100 text-amber-900 border-amber-300 font-bold',
    colBg: 'bg-amber-50/60',
  },
  {
    short: 'T7',
    type: 'sat',
    isWeekend: true,
    badgeClass: 'bg-rose-100 text-rose-900 border-rose-300 font-bold',
    colBg: 'bg-rose-50/60',
  },
];

export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function toISODate(dt: Date): string {
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysISO(iso: string, offsetDays: number): string {
  const dt = parseISODate(iso);
  dt.setDate(dt.getDate() + offsetDays);
  return toISODate(dt);
}

/** DD/MM/YYYY */
export function formatVNDate(iso: string): string {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

/** DD/MM */
export function formatShortVNDate(iso: string): string {
  const [, m, d] = iso.split('-');
  return `${d}/${m}`;
}

export function getDayInfo(iso: string): DayInfo {
  const jsDay = parseISODate(iso).getDay();
  return { ...DAY_MAP[jsDay], jsDay };
}

/** Kiểm tra có phải tối Thứ 6 (5) hoặc Thứ 7 (6) hay không */
export function isFriOrSat(iso: string): boolean {
  const jsDay = parseISODate(iso).getDay();
  return jsDay === 5 || jsDay === 6;
}
