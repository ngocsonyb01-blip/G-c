import { DEFAULT_ADMIN_PASS, FALLBACK_STORAGE_KEYS, STORAGE_KEY } from '../data/constants';
import { PERSONNEL_SEED } from '../data/personnel.seed';
import { SCHEDULES_2026_SEED } from '../data/schedules2026.seed';
import { formatShortNameFromFull } from '../domain/personnel.utils';
import { AppState, Person } from '../types/duty.types';
import { supabase } from './supabase.client';

const CLOUD_TABLE = 'duty_state';
const CLOUD_ROW_ID = 'main';
const IS_TEST_MODE =
  import.meta.env.VITE_TEST_MODE === 'true' || import.meta.env.MODE === 'test';
const ACTIVE_STORAGE_KEY = IS_TEST_MODE ? 'cham_cong_cat_gac_test_v1' : STORAGE_KEY;

function normalizeAlias(name: string): string {
  const t = name.trim();
  if (t === 'Sơn Ts') return 'Sơn Th';
  if (t === 'P. Thắng' || t === 'P.Thắng') return 'Thắng';
  if (t === 'Tùng Tk') return 'Tùng Tđ';
  return t;
}

/**
 * Hợp nhất bí danh (Sơn Ts -> Sơn Th, P. Thắng -> Thắng) một cách an toàn,
 * bảo toàn toàn bộ tên đầy đủ (fullName) và dữ liệu người dùng đã nhập.
 */
function migrateStateAliases(state: AppState): AppState {
  // Nếu dữ liệu đã được người dùng lưu với shortNameMigrated = true, giữ nguyên toàn bộ tên rút gọn & lịch
  if (state.shortNameMigrated) {
    if (state.dec19LockedPatched) {
      return state;
    }
    const patchedSheets = state.sheets.map((m) => ({
      ...m,
      days: m.days.map((d) => {
        if (m.id === 'T12_2026' && d.date === '2026-12-19') {
          const nextShifts = [...d.shifts];
          nextShifts[3] = { assigned: '', actual: '', locked: true };
          nextShifts[4] = { assigned: '', actual: '', locked: true };
          nextShifts[5] = { assigned: '', actual: '', locked: true };
          return { ...d, shifts: nextShifts };
        }
        return d;
      }),
    }));
    return {
      ...state,
      sheets: patchedSheets,
      dec19LockedPatched: true,
    };
  }

  const personMap = new Map<string, Person>();
  state.personnel.forEach((p) => {
    const canonical = normalizeAlias(p.name);
    const existing = personMap.get(canonical);
    if (!existing) {
      personMap.set(canonical, {
        ...p,
        name: canonical,
        fullName: p.fullName && p.fullName !== p.name ? p.fullName : undefined,
      });
    } else {
      personMap.set(canonical, {
        ...existing,
        active: existing.active || p.active,
        exemptFriSat: existing.exemptFriSat || p.exemptFriSat,
        fullName:
          existing.fullName && existing.fullName !== existing.name
            ? existing.fullName
            : p.fullName && p.fullName !== p.name
            ? p.fullName
            : existing.fullName,
      });
    }
  });

  // Chuyển đổi 1 lần tên rút gọn sang dạng N.V.Bắc cho những người đã có tên đầy đủ (>= 2 từ)
  const renameMap = new Map<string, string>();
  const usedShortNames = new Set(
    Array.from(personMap.values()).map((p) => p.name)
  );
  const convertedPersonnel = Array.from(personMap.values()).map((p) => {
    if (
      p.fullName &&
      p.fullName.trim().split(/\s+/).length >= 2 &&
      !p.name.includes('.')
    ) {
      const candidate = formatShortNameFromFull(p.fullName);
      if (candidate && candidate !== p.name && !usedShortNames.has(candidate)) {
        usedShortNames.delete(p.name);
        usedShortNames.add(candidate);
        renameMap.set(p.name, candidate);
        return { ...p, name: candidate };
      }
    }
    return p;
  });

  const applyRename = (n: string): string => {
    const aliased = normalizeAlias(n);
    return renameMap.get(aliased) || aliased;
  };

  const sheets = state.sheets.map((m) => {
    let nextAvailability = m.availability;
    if (m.availability) {
      const remappedAvail: Record<string, string[]> = {};
      Object.entries(m.availability).forEach(([k, v]) => {
        remappedAvail[applyRename(k)] = v;
      });
      nextAvailability = remappedAvail;
    }

    return {
      ...m,
      participants: m.participants
        ? Array.from(new Set(m.participants.map(applyRename)))
        : undefined,
      availability: nextAvailability,
      days: m.days.map((d) => {
        const normalizedShifts = d.shifts.map((cell) => ({
          ...cell,
          assigned: cell.locked ? '' : cell.assigned ? applyRename(cell.assigned) : '',
          actual: cell.locked ? '' : cell.actual ? applyRename(cell.actual) : '',
          ...(cell.locked ? { locked: true } : {}),
        }));
        // Khóa 1 lần 3 ca khuya ngày 19/12/2026 (chỉ gác đến 00:00) cho dữ liệu cũ đang lưu
        if (m.id === 'T12_2026' && d.date === '2026-12-19' && !state.dec19LockedPatched) {
          normalizedShifts[3] = { assigned: '', actual: '', locked: true };
          normalizedShifts[4] = { assigned: '', actual: '', locked: true };
          normalizedShifts[5] = { assigned: '', actual: '', locked: true };
        }
        return { ...d, shifts: normalizedShifts };
      }),
    };
  });

  return {
    ...state,
    personnel: convertedPersonnel.sort((a, b) => a.name.localeCompare(b.name, 'vi')),
    sheets,
    dec19LockedPatched: true,
    shortNameMigrated: true,
  };
}

function cloneDefaultState(): AppState {
  return {
    personnel: PERSONNEL_SEED.map((p) => ({ ...p })),
    sheets: JSON.parse(JSON.stringify(SCHEDULES_2026_SEED)),
    activeSheetId:
      SCHEDULES_2026_SEED[SCHEDULES_2026_SEED.length - 1]?.id || 'T12_2026',
    adminPass: DEFAULT_ADMIN_PASS,
    dec19LockedPatched: true,
    shortNameMigrated: true,
  };
}

export const storageService = {
  loadState(): AppState {
    try {
      let raw = localStorage.getItem(ACTIVE_STORAGE_KEY);
      if (!raw && !IS_TEST_MODE) {
        for (const key of FALLBACK_STORAGE_KEYS) {
          raw = localStorage.getItem(key);
          if (raw) break;
        }
      }
      if (!raw) return cloneDefaultState();
      const parsed = JSON.parse(raw) as Partial<AppState>;
      if (!parsed || !Array.isArray(parsed.sheets) || !Array.isArray(parsed.personnel)) {
        return cloneDefaultState();
      }
      const loaded: AppState = {
        personnel: parsed.personnel,
        sheets: parsed.sheets,
        activeSheetId:
          parsed.activeSheetId ||
          parsed.sheets[parsed.sheets.length - 1]?.id ||
          'T12_2026',
        adminPass: parsed.adminPass || DEFAULT_ADMIN_PASS,
        dec19LockedPatched: parsed.dec19LockedPatched,
        shortNameMigrated: parsed.shortNameMigrated,
      };
      return migrateStateAliases(loaded);
    } catch {
      return cloneDefaultState();
    }
  },

  saveState(state: AppState): void {
    try {
      localStorage.setItem(ACTIVE_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota / private browsing errors
    }
  },

  exportBackupJSON(state: AppState): string {
    return JSON.stringify(
      {
        version: 1,
        exportedAt: new Date().toISOString(),
        data: state,
      },
      null,
      2
    );
  },

  parseBackupJSON(rawJson: string): AppState {
    const parsed = JSON.parse(rawJson) as
      | { data?: Partial<AppState> }
      | Partial<AppState>;
    const candidate =
      'data' in parsed && parsed.data ? parsed.data : (parsed as Partial<AppState>);

    if (
      !candidate ||
      !Array.isArray(candidate.personnel) ||
      !Array.isArray(candidate.sheets)
    ) {
      throw new Error('File JSON không đúng định dạng dữ liệu Chấm Công & Cắt Gác');
    }

    return migrateStateAliases({
      personnel: candidate.personnel,
      sheets: candidate.sheets,
      activeSheetId:
        candidate.activeSheetId ||
        candidate.sheets[candidate.sheets.length - 1]?.id ||
        'T12_2026',
      adminPass: candidate.adminPass || DEFAULT_ADMIN_PASS,
      dec19LockedPatched: candidate.dec19LockedPatched,
      shortNameMigrated: candidate.shortNameMigrated,
    });
  },

  importBackupJSON(rawJson: string): AppState {
    const nextState = this.parseBackupJSON(rawJson);
    this.saveState(nextState);
    return nextState;
  },

  createFreshDefaultState(): AppState {
    return cloneDefaultState();
  },

  resetState(): AppState {
    const fresh = cloneDefaultState();
    this.saveState(fresh);
    return fresh;
  },

  async fetchRemoteUpdatedAt(): Promise<string | null> {
    if (IS_TEST_MODE) return null;
    try {
      const { data, error } = await supabase
        .from(CLOUD_TABLE)
        .select('updated_at')
        .eq('id', CLOUD_ROW_ID)
        .maybeSingle();
      if (error || !data) return null;
      return (data as { updated_at?: string }).updated_at || null;
    } catch {
      return null;
    }
  },

  async fetchRemoteState(): Promise<AppState | null> {
    if (IS_TEST_MODE && localStorage.getItem(ACTIVE_STORAGE_KEY)) {
      return this.loadState();
    }
    try {
      const { data, error } = await supabase
        .from(CLOUD_TABLE)
        .select('state_json')
        .eq('id', CLOUD_ROW_ID)
        .maybeSingle();

      if (error || !data || !data.state_json) return null;
      const candidate = data.state_json as Partial<AppState>;
      if (!Array.isArray(candidate.personnel) || !Array.isArray(candidate.sheets)) {
        return null;
      }
      const migrated = migrateStateAliases({
        personnel: candidate.personnel,
        sheets: candidate.sheets,
        activeSheetId:
          candidate.activeSheetId ||
          candidate.sheets[candidate.sheets.length - 1]?.id ||
          'T12_2026',
        adminPass: candidate.adminPass || DEFAULT_ADMIN_PASS,
        dec19LockedPatched: candidate.dec19LockedPatched,
        shortNameMigrated: candidate.shortNameMigrated,
      });
      this.saveState(migrated);
      return migrated;
    } catch {
      return null;
    }
  },

  async pushRemoteState(state: AppState): Promise<boolean> {
    if (IS_TEST_MODE) {
      this.saveState(state);
      return true;
    }
    try {
      const { error } = await supabase.from(CLOUD_TABLE).upsert(
        {
          id: CLOUD_ROW_ID,
          state_json: state,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'id' }
      );
      return !error;
    } catch {
      return false;
    }
  },

  subscribeRemoteState(onRemoteUpdate: (state: AppState) => void): () => void {
    if (IS_TEST_MODE) return () => {};
    const channel = supabase
      .channel('duty-state-realtime')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: CLOUD_TABLE,
          filter: `id=eq.${CLOUD_ROW_ID}`,
        },
        (payload) => {
          const row = payload.new as { state_json?: Partial<AppState> } | undefined;
          const candidate = row?.state_json;
          if (
            !candidate ||
            !Array.isArray(candidate.personnel) ||
            !Array.isArray(candidate.sheets)
          ) {
            return;
          }
          const migrated = migrateStateAliases({
            personnel: candidate.personnel,
            sheets: candidate.sheets,
            activeSheetId:
              candidate.activeSheetId ||
              candidate.sheets[candidate.sheets.length - 1]?.id ||
              'T12_2026',
            adminPass: candidate.adminPass || DEFAULT_ADMIN_PASS,
            dec19LockedPatched: candidate.dec19LockedPatched,
            shortNameMigrated: candidate.shortNameMigrated,
          });
          this.saveState(migrated);
          onRemoteUpdate(migrated);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  },
};
