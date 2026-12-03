import { DEFAULT_ADMIN_PASS } from '../data/constants';
import { AppState, UnitMembership, UnitRole } from '../types/duty.types';
import { supabase } from './supabase.client';

const IS_TEST_MODE =
  import.meta.env.VITE_TEST_MODE === 'true' || import.meta.env.MODE === 'test';

const TEST_UNITS_KEY = 'gac_test_units_v1';
const TEST_MEMBERS_KEY = 'gac_test_unit_members_v1';
const TEST_UNIT_STATE_PREFIX = 'gac_test_unit_state_v1_';

interface StoredTestUnit {
  id: string;
  name: string;
  inviteCode: string;
  ownerId: string;
  createdAt: string;
}

interface StoredTestMember {
  unitId: string;
  userId: string;
  role: UnitRole;
  linkedPersonName?: string;
}

function getStorage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function loadTestUnits(): StoredTestUnit[] {
  const ls = getStorage();
  if (!ls) return [];
  try {
    const raw = ls.getItem(TEST_UNITS_KEY);
    return raw ? (JSON.parse(raw) as StoredTestUnit[]) : [];
  } catch {
    return [];
  }
}

function saveTestUnits(units: StoredTestUnit[]): void {
  const ls = getStorage();
  if (!ls) return;
  try {
    ls.setItem(TEST_UNITS_KEY, JSON.stringify(units));
  } catch {
    // Ignore storage errors
  }
}

function loadTestMembers(): StoredTestMember[] {
  const ls = getStorage();
  if (!ls) return [];
  try {
    const raw = ls.getItem(TEST_MEMBERS_KEY);
    return raw ? (JSON.parse(raw) as StoredTestMember[]) : [];
  } catch {
    return [];
  }
}

function saveTestMembers(members: StoredTestMember[]): void {
  const ls = getStorage();
  if (!ls) return;
  try {
    ls.setItem(TEST_MEMBERS_KEY, JSON.stringify(members));
  } catch {
    // Ignore storage errors
  }
}

export function generateInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `GAC-${suffix}`;
}

export const unitService = {
  async listUserUnits(userId: string): Promise<UnitMembership[]> {
    if (IS_TEST_MODE) {
      const units = loadTestUnits();
      const members = loadTestMembers().filter((m) => m.userId === userId);
      return members
        .map((m) => {
          const u = units.find((unit) => unit.id === m.unitId);
          if (!u) return null;
          return {
            unitId: u.id,
            unitName: u.name,
            inviteCode: u.inviteCode,
            role: m.role,
            linkedPersonName: m.linkedPersonName,
          } as UnitMembership;
        })
        .filter((x): x is UnitMembership => Boolean(x));
    }

    const { data, error } = await supabase
      .from('unit_members')
      .select('unit_id, role, linked_person_name, units(id, name, invite_code)')
      .eq('user_id', userId);

    if (error || !data) return [];

    return data
      .map((row) => {
        const uRaw = (row as { units?: unknown }).units;
        const unitObj = Array.isArray(uRaw)
          ? (uRaw[0] as { id: string; name: string; invite_code: string } | undefined)
          : (uRaw as { id: string; name: string; invite_code: string } | null);
        if (!unitObj) return null;
        return {
          unitId: unitObj.id,
          unitName: unitObj.name,
          inviteCode: unitObj.invite_code,
          role: (row as { role: UnitRole }).role,
          linkedPersonName:
            (row as { linked_person_name?: string | null }).linked_person_name ||
            undefined,
        } as UnitMembership;
      })
      .filter((x): x is UnitMembership => Boolean(x));
  },

  async createUnit(
    userId: string,
    unitName: string,
    initialState: AppState
  ): Promise<UnitMembership> {
    const cleanName = unitName.trim();
    if (!cleanName) {
      throw new Error('Vui lòng nhập tên đơn vị!');
    }
    const inviteCode = generateInviteCode();

    if (IS_TEST_MODE) {
      const units = loadTestUnits();
      const unitId = `unit_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const newUnit: StoredTestUnit = {
        id: unitId,
        name: cleanName,
        inviteCode,
        ownerId: userId,
        createdAt: new Date().toISOString(),
      };
      units.push(newUnit);
      saveTestUnits(units);

      const members = loadTestMembers();
      members.push({ unitId, userId, role: 'admin' });
      saveTestMembers(members);

      await this.saveUnitState(unitId, initialState);

      return {
        unitId,
        unitName: cleanName,
        inviteCode,
        role: 'admin',
      };
    }

    const { data, error } = await supabase.rpc('create_unit_with_state', {
      p_name: cleanName,
      p_invite_code: inviteCode,
      p_initial_state: initialState,
    });
    if (error || !data) {
      throw new Error(error?.message || 'Không thể tạo đơn vị mới');
    }
    return data as UnitMembership;
  },

  async joinUnitByCode(
    userId: string,
    inviteCode: string
  ): Promise<UnitMembership> {
    const normalized = inviteCode.trim().toUpperCase();
    if (!normalized) {
      throw new Error('Vui lòng nhập mã mời đơn vị!');
    }

    if (IS_TEST_MODE) {
      const units = loadTestUnits();
      const target = units.find((u) => u.inviteCode.toUpperCase() === normalized);
      if (!target) {
        throw new Error('Mã mời đơn vị không tồn tại!');
      }
      const members = loadTestMembers();
      let existing = members.find(
        (m) => m.unitId === target.id && m.userId === userId
      );
      if (!existing) {
        existing = { unitId: target.id, userId, role: 'member' };
        members.push(existing);
        saveTestMembers(members);
      }
      return {
        unitId: target.id,
        unitName: target.name,
        inviteCode: target.inviteCode,
        role: existing.role,
        linkedPersonName: existing.linkedPersonName,
      };
    }

    const { data, error } = await supabase.rpc('join_unit_by_code', {
      p_invite_code: normalized,
      p_linked_person_name: null,
    });
    if (error || !data) {
      throw new Error(error?.message || 'Mã mời không hợp lệ');
    }
    return data as UnitMembership;
  },

  async updateMemberLinkedPerson(
    unitId: string,
    userId: string,
    personName: string
  ): Promise<boolean> {
    const clean = personName.trim() || null;

    if (IS_TEST_MODE) {
      const members = loadTestMembers();
      const idx = members.findIndex(
        (m) => m.unitId === unitId && m.userId === userId
      );
      if (idx < 0) return false;
      members[idx].linkedPersonName = clean || undefined;
      saveTestMembers(members);
      return true;
    }

    const { error } = await supabase
      .from('unit_members')
      .update({ linked_person_name: clean })
      .eq('unit_id', unitId)
      .eq('user_id', userId);

    return !error;
  },

  async loadUnitState(unitId: string): Promise<AppState | null> {
    if (IS_TEST_MODE) {
      const ls = getStorage();
      if (!ls) return null;
      try {
        const raw = ls.getItem(`${TEST_UNIT_STATE_PREFIX}${unitId}`);
        if (!raw) return null;
        return JSON.parse(raw) as AppState;
      } catch {
        return null;
      }
    }

    const { data, error } = await supabase
      .from('unit_states')
      .select('state_json')
      .eq('unit_id', unitId)
      .maybeSingle();

    if (error || !data?.state_json) return null;
    const candidate = data.state_json as Partial<AppState>;
    if (!Array.isArray(candidate.personnel) || !Array.isArray(candidate.sheets)) {
      return null;
    }
    return {
      personnel: candidate.personnel,
      sheets: candidate.sheets,
      activeSheetId:
        candidate.activeSheetId ||
        candidate.sheets[candidate.sheets.length - 1]?.id ||
        'T12_2026',
      adminPass: candidate.adminPass || DEFAULT_ADMIN_PASS,
      dec19LockedPatched: candidate.dec19LockedPatched,
    };
  },

  async saveUnitState(unitId: string, state: AppState): Promise<boolean> {
    if (IS_TEST_MODE) {
      const ls = getStorage();
      if (!ls) return false;
      try {
        ls.setItem(`${TEST_UNIT_STATE_PREFIX}${unitId}`, JSON.stringify(state));
        return true;
      } catch {
        return false;
      }
    }

    const { error } = await supabase.from('unit_states').upsert(
      {
        unit_id: unitId,
        state_json: state,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'unit_id' }
    );
    return !error;
  },

  subscribeUnitState(
    unitId: string,
    onUpdate: (state: AppState) => void
  ): () => void {
    if (IS_TEST_MODE) return () => {};

    const channel = supabase
      .channel(`unit-state-${unitId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'unit_states',
          filter: `unit_id=eq.${unitId}`,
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
          onUpdate({
            personnel: candidate.personnel,
            sheets: candidate.sheets,
            activeSheetId:
              candidate.activeSheetId ||
              candidate.sheets[candidate.sheets.length - 1]?.id ||
              'T12_2026',
            adminPass: candidate.adminPass || DEFAULT_ADMIN_PASS,
            dec19LockedPatched: candidate.dec19LockedPatched,
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  },
};
