import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { SHIFTS } from '../data/constants';
import { formatShortVNDate } from '../domain/date.utils';
import { getPersonName } from '../domain/shift.utils';
import { MonthSheet } from '../types/duty.types';

const NOTIFICATION_CHANNEL_ID = 'gac_schedule_alerts';
const LAST_SEEN_KEY_PREFIX = 'gac_seen_user_shifts_v1_';
const INBOX_KEY_PREFIX = 'gac_notif_inbox_v1_';

let channelReady = false;
let notifSeq = 1000;

export interface AppNotificationItem {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  read: boolean;
}

export function loadUserNotifications(userCode: string): AppNotificationItem[] {
  try {
    const raw = localStorage.getItem(`${INBOX_KEY_PREFIX}${userCode}`);
    if (!raw) return [];
    const arr = JSON.parse(raw) as AppNotificationItem[];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export function saveUserNotifications(
  userCode: string,
  items: AppNotificationItem[]
): void {
  try {
    localStorage.setItem(
      `${INBOX_KEY_PREFIX}${userCode}`,
      JSON.stringify(items.slice(0, 50))
    );
  } catch {
    // Ignore storage errors
  }
}

export interface UserShiftEntry {
  key: string;
  date: string;
  shiftLabel: string;
  monthName: string;
  assigned: string;
  actual: string;
}

function collectUserShifts(sheets: MonthSheet[], personName: string): Map<string, UserShiftEntry> {
  const map = new Map<string, UserShiftEntry>();
  if (!personName) return map;

  sheets.forEach((m) => {
    m.days.forEach((d) => {
      d.shifts.forEach((cell, sIdx) => {
        if (cell.locked) return;
        const effective = getPersonName(cell);
        if (effective === personName || cell.assigned === personName) {
          const shiftLabel =
            m.shiftConfigs?.[sIdx]?.label || SHIFTS[sIdx]?.label || `Ca ${sIdx + 1}`;
          const key = `${d.date}|${sIdx}`;
          map.set(key, {
            key,
            date: d.date,
            shiftLabel,
            monthName: m.shortName || m.name,
            assigned: cell.assigned,
            actual: cell.actual,
          });
        }
      });
    });
  });
  return map;
}

export interface UserScheduleDiff {
  added: UserShiftEntry[];
  changed: UserShiftEntry[];
  removed: UserShiftEntry[];
}

export function diffUserSchedule(
  prevSheets: MonthSheet[],
  nextSheets: MonthSheet[],
  personName: string
): UserScheduleDiff {
  const prevMap = collectUserShifts(prevSheets, personName);
  const nextMap = collectUserShifts(nextSheets, personName);

  const added: UserShiftEntry[] = [];
  const changed: UserShiftEntry[] = [];
  const removed: UserShiftEntry[] = [];

  nextMap.forEach((nextEntry, key) => {
    const prevEntry = prevMap.get(key);
    if (!prevEntry) {
      added.push(nextEntry);
    } else if (
      prevEntry.assigned !== nextEntry.assigned ||
      prevEntry.actual !== nextEntry.actual
    ) {
      changed.push(nextEntry);
    }
  });

  prevMap.forEach((prevEntry, key) => {
    if (!nextMap.has(key)) {
      removed.push(prevEntry);
    }
  });

  return { added, changed, removed };
}

export function saveUserSeenSnapshot(userCode: string, sheets: MonthSheet[], personName: string): void {
  try {
    const entries = Array.from(collectUserShifts(sheets, personName).values());
    localStorage.setItem(`${LAST_SEEN_KEY_PREFIX}${userCode}`, JSON.stringify(entries));
  } catch {
    // Ignore storage errors
  }
}

export function loadUserSeenSnapshot(userCode: string): Map<string, UserShiftEntry> | null {
  try {
    const raw = localStorage.getItem(`${LAST_SEEN_KEY_PREFIX}${userCode}`);
    if (!raw) return null;
    const arr = JSON.parse(raw) as UserShiftEntry[];
    if (!Array.isArray(arr)) return null;
    const map = new Map<string, UserShiftEntry>();
    arr.forEach((e) => {
      if (e?.key) map.set(e.key, e);
    });
    return map;
  } catch {
    return null;
  }
}

export function diffUserSnapshot(
  prevMap: Map<string, UserShiftEntry>,
  nextSheets: MonthSheet[],
  personName: string
): UserScheduleDiff {
  const nextMap = collectUserShifts(nextSheets, personName);
  const added: UserShiftEntry[] = [];
  const changed: UserShiftEntry[] = [];
  const removed: UserShiftEntry[] = [];

  nextMap.forEach((nextEntry, key) => {
    const prevEntry = prevMap.get(key);
    if (!prevEntry) {
      added.push(nextEntry);
    } else if (
      prevEntry.assigned !== nextEntry.assigned ||
      prevEntry.actual !== nextEntry.actual
    ) {
      changed.push(nextEntry);
    }
  });

  prevMap.forEach((prevEntry, key) => {
    if (!nextMap.has(key)) {
      removed.push(prevEntry);
    }
  });

  return { added, changed, removed };
}

export const notificationService = {
  async init(): Promise<void> {
    if (Capacitor.isNativePlatform()) {
      try {
        if (!channelReady) {
          await LocalNotifications.createChannel({
            id: NOTIFICATION_CHANNEL_ID,
            name: 'Thông báo lịch gác',
            description: 'Thông báo nổi khi lịch gác của bạn được thêm hoặc thay đổi',
            importance: 5,
            visibility: 1,
            sound: 'default',
            vibration: true,
          });
          channelReady = true;
        }
        const perm = await LocalNotifications.checkPermissions();
        if (perm.display !== 'granted') {
          await LocalNotifications.requestPermissions();
        }
      } catch {
        // Ignore on unsupported devices
      }
      return;
    }

    if (typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'default') {
        try {
          await Notification.requestPermission();
        } catch {
          // Ignore
        }
      }
    }
  },

  async notifyScheduleChange(
    personName: string,
    diff: UserScheduleDiff
  ): Promise<{ title: string; body: string } | null> {
    const total = diff.added.length + diff.changed.length + diff.removed.length;
    if (total === 0) return null;

    const previewItems = [
      ...diff.added.map((e) => `+ ${formatShortVNDate(e.date)} (${e.shiftLabel})`),
      ...diff.changed.map((e) => `~ ${formatShortVNDate(e.date)} (${e.shiftLabel})`),
      ...diff.removed.map((e) => `- ${formatShortVNDate(e.date)} (${e.shiftLabel})`),
    ];
    const summaryText =
      previewItems.slice(0, 4).join(', ') +
      (previewItems.length > 4 ? ` (+${previewItems.length - 4} ca khác)` : '');

    const title =
      diff.added.length > 0 && diff.changed.length === 0 && diff.removed.length === 0
        ? `Lịch gác mới cho ${personName}`
        : `Cập nhật lịch gác (${personName})`;
    const body = summaryText;

    if (Capacitor.isNativePlatform()) {
      try {
        await this.init();
        notifSeq += 1;
        await LocalNotifications.schedule({
          notifications: [
            {
              id: notifSeq,
              title,
              body,
              channelId: NOTIFICATION_CHANNEL_ID,
              autoCancel: true,
              schedule: { at: new Date(Date.now() + 150) },
            },
          ],
        });
      } catch {
        // Ignore if user denied notifications
      }
    } else if (
      typeof window !== 'undefined' &&
      'Notification' in window &&
      Notification.permission === 'granted'
    ) {
      try {
        new Notification(title, { body, icon: './app-icon.jpg' });
      } catch {
        // Ignore
      }
    }

    return { title, body };
  },
};
