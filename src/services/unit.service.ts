import { DEFAULT_ADMIN_PASS } from '../data/constants';
import { AppState, UnitMemberRecord, UnitMembership, UnitRole } from '../types/duty.types';
import { supabase } from './supabase.client';

const IS_TEST_MODE =
  import.meta.env.VITE_TEST_MODE === 'true' || import.meta.env.MODE === 'test';

const TEST_UNITS_KEY = 'gac_test_units_v1';
const TEST_MEMBERS_KEY = 'gac_test_unit_members_v1';
const TEST_UNIT_STATE_PREFIX = 'gac_test_unit_state_v1_';
const UNIT_CACHE_PREFIX = 'gac_unit_cache_v1_';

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
  displayName?: string;
  email?: string;
  joinedAt?: string;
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

function cacheUnitState(unitId: string, state: AppState): void {
  const ls = getStorage();
  if (!ls) return;
  try {
    ls.setItem(`${UNIT_CACHE_PREFIX}${unitId}`, JSON.stringify(state));
  } catch {
    // Ignore quota errors
  }
}

function readCachedUnitState(unitId: string): AppState | null {
  const ls = getStorage();
  if (!ls) return null;
  try {
    const raw = ls.getItem(`${UNIT_CACHE_PREFIX}${unitId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AppState>;
    if (!Array.isArray(parsed.personnel) || !Array.isArray(parsed.sheets)) return null;
    return {
      personnel: parsed.personnel,
      sheets: parsed.sheets,
      activeSheetId:
        parsed.activeSheetId ||
        parsed.sheets[parsed.sheets.length - 1]?.id ||
        'T12_2026',
      adminPass: parsed.adminPass || DEFAULT_ADMIN_PASS,
      dec19LockedPatched: parsed.dec19LockedPatched,
    };
  } catch {
    return null;
  }
}

function clearCachedUnitState(unitId: string): void {
  const ls = getStorage();
  if (!ls) return;
  try {
    ls.removeItem(`${UNIT_CACHE_PREFIX}${unitId}`);
  } catch {
    // Ignore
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
            isOwner: u.ownerId === userId,
          } as UnitMembership;
        })
        .filter((x): x is UnitMembership => Boolean(x));
    }

    const { data, error } = await supabase
      .from('unit_members')
      .select('unit_id, role, linked_person_name, units(id, name, invite_code, owner_id)')
      .eq('user_id', userId);

    if (error || !data) return [];

    return data
      .map((row) => {
        const uRaw = (row as { units?: unknown }).units;
        const unitObj = Array.isArray(uRaw)
          ? (uRaw[0] as
              | { id: string; name: string; invite_code: string; owner_id?: string }
              | undefined)
          : (uRaw as
              | { id: string; name: string; invite_code: string; owner_id?: string }
              | null);
        if (!unitObj) return null;
        return {
          unitId: unitObj.id,
          unitName: unitObj.name,
          inviteCode: unitObj.invite_code,
          role: (row as { role: UnitRole }).role,
          linkedPersonName:
            (row as { linked_person_name?: string | null }).linked_person_name ||
            undefined,
          isOwner: unitObj.owner_id === userId,
        } as UnitMembership;
      })
      .filter((x): x is UnitMembership => Boolean(x));
  },

  async createUnit(
    userId: string,
    unitName: string,
    initialState: AppState,
    ownerInfo?: { displayName?: string; email?: string; linkedPersonName?: string }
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
      members.push({
        unitId,
        userId,
        role: 'admin',
        linkedPersonName: ownerInfo?.linkedPersonName || undefined,
        displayName: ownerInfo?.displayName || 'Admin',
        email: ownerInfo?.email || '',
        joinedAt: new Date().toISOString(),
      });
      saveTestMembers(members);

      await this.saveUnitState(unitId, initialState);

      return {
        unitId,
        unitName: cleanName,
        inviteCode,
        role: 'admin',
        linkedPersonName: ownerInfo?.linkedPersonName || undefined,
        isOwner: true,
      };
    }

    const { data, error } = await supabase.rpc('create_unit_with_state', {
      p_name: cleanName,
      p_invite_code: inviteCode,
      p_initial_state: initialState,
      p_display_name: ownerInfo?.displayName || null,
      p_email: ownerInfo?.email || null,
      p_linked_person_name: ownerInfo?.linkedPersonName || null,
    });
    if (error || !data) {
      throw new Error(error?.message || 'Không thể tạo đơn vị mới');
    }
    const created = data as UnitMembership;
    cacheUnitState(created.unitId, initialState);
    return created;
  },

  async joinUnitByCode(
    userId: string,
    inviteCode: string,
    memberInfo?: { displayName?: string; email?: string }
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
        existing = {
          unitId: target.id,
          userId,
          role: 'member',
          displayName: memberInfo?.displayName || 'Thành viên',
          email: memberInfo?.email || '',
          joinedAt: new Date().toISOString(),
        };
        members.push(existing);
        saveTestMembers(members);
      }
      return {
        unitId: target.id,
        unitName: target.name,
        inviteCode: target.inviteCode,
        role: existing.role,
        linkedPersonName: existing.linkedPersonName,
        isOwner: target.ownerId === userId,
      };
    }

    const { data, error } = await supabase.rpc('join_unit_by_code', {
      p_invite_code: normalized,
      p_linked_person_name: null,
      p_display_name: memberInfo?.displayName || null,
      p_email: memberInfo?.email || null,
    });
    if (error || !data) {
      throw new Error(error?.message || 'Mã mời không hợp lệ');
    }
    return data as UnitMembership;
  },

  async listUnitMembers(unitId: string): Promise<UnitMemberRecord[]> {
    if (IS_TEST_MODE) {
      const units = loadTestUnits();
      const targetUnit = units.find((u) => u.id === unitId);
      const members = loadTestMembers().filter((m) => m.unitId === unitId);
      return members.map((m) => ({
        userId: m.userId,
        email: m.email || '',
        displayName: m.displayName || m.email || 'Thành viên',
        role: m.role,
        linkedPersonName: m.linkedPersonName,
        isOwner: targetUnit?.ownerId === m.userId,
        joinedAt: m.joinedAt,
      }));
    }

    const [{ data: unitRow }, { data, error }] = await Promise.all([
      supabase.from('units').select('owner_id').eq('id', unitId).maybeSingle(),
      supabase
        .from('unit_members')
        .select('user_id, role, linked_person_name, display_name, email, joined_at')
        .eq('unit_id', unitId)
        .order('joined_at', { ascending: true }),
    ]);

    if (error || !data) return [];
    const ownerId = (unitRow as { owner_id?: string } | null)?.owner_id;

    return data.map((row) => {
      const r = row as {
        user_id: string;
        role: UnitRole;
        linked_person_name?: string | null;
        display_name?: string | null;
        email?: string | null;
        joined_at?: string;
      };
      return {
        userId: r.user_id,
        email: r.email || '',
        displayName: r.display_name || r.email || 'Thành viên',
        role: r.role,
        linkedPersonName: r.linked_person_name || undefined,
        isOwner: ownerId === r.user_id,
        joinedAt: r.joined_at,
      };
    });
  },

  async renameUnit(unitId: string, newName: string): Promise<string> {
    const clean = newName.trim();
    if (!clean) {
      throw new Error('Tên đơn vị không được để trống!');
    }

    if (IS_TEST_MODE) {
      const units = loadTestUnits();
      const idx = units.findIndex((u) => u.id === unitId);
      if (idx < 0) throw new Error('Không tìm thấy đơn vị!');
      units[idx].name = clean;
      saveTestUnits(units);
      return clean;
    }

    const { data, error } = await supabase.rpc('rename_unit', {
      p_unit_id: unitId,
      p_name: clean,
    });
    if (error) {
      throw new Error(error.message || 'Không thể đổi tên đơn vị');
    }
    return (data as string) || clean;
  },

  async regenerateInviteCode(unitId: string): Promise<string> {
    const newCode = generateInviteCode();

    if (IS_TEST_MODE) {
      const units = loadTestUnits();
      const idx = units.findIndex((u) => u.id === unitId);
      if (idx < 0) throw new Error('Không tìm thấy đơn vị!');
      units[idx].inviteCode = newCode;
      saveTestUnits(units);
      return newCode;
    }

    const { data, error } = await supabase.rpc('regenerate_unit_invite_code', {
      p_unit_id: unitId,
      p_new_code: newCode,
    });
    if (error) {
      throw new Error(error.message || 'Không thể tạo mã mời mới');
    }
    return (data as string) || newCode;
  },

  async updateMemberRole(
    unitId: string,
    targetUserId: string,
    role: UnitRole
  ): Promise<boolean> {
    if (IS_TEST_MODE) {
      const unit = loadTestUnits().find((u) => u.id === unitId);
      if (unit && unit.ownerId === targetUserId && role !== 'admin') {
        throw new Error('Không thể hạ quyền của Chủ đơn vị!');
      }
      const members = loadTestMembers();
      const idx = members.findIndex(
        (m) => m.unitId === unitId && m.userId === targetUserId
      );
      if (idx < 0) return false;
      if (members[idx].role === 'admin' && role === 'member') {
        const adminCount = members.filter(
          (m) => m.unitId === unitId && m.role === 'admin'
        ).length;
        if (adminCount <= 1) {
          throw new Error('Đơn vị phải giữ lại ít nhất 1 Admin!');
        }
      }
      members[idx].role = role;
      saveTestMembers(members);
      return true;
    }

    const { error } = await supabase.rpc('update_unit_member_role', {
      p_unit_id: unitId,
      p_target_user_id: targetUserId,
      p_role: role,
    });
    if (error) {
      throw new Error(error.message || 'Không thể thay đổi vai trò');
    }
    return true;
  },

  async removeOrLeaveUnit(unitId: string, targetUserId: string): Promise<boolean> {
    if (IS_TEST_MODE) {
      const unit = loadTestUnits().find((u) => u.id === unitId);
      if (unit && unit.ownerId === targetUserId) {
        throw new Error('Chủ đơn vị không thể tự rời đơn vị (hãy dùng Xóa đơn vị)!');
      }
      const members = loadTestMembers();
      const next = members.filter(
        (m) => !(m.unitId === unitId && m.userId === targetUserId)
      );
      saveTestMembers(next);
      return true;
    }

    const { error } = await supabase.rpc('remove_unit_member', {
      p_unit_id: unitId,
      p_target_user_id: targetUserId,
    });
    if (error) {
      throw new Error(error.message || 'Không thể xóa/rời đơn vị');
    }
    return true;
  },

  async deleteUnit(unitId: string, requesterUserId?: string): Promise<boolean> {
    if (IS_TEST_MODE) {
      const units = loadTestUnits();
      const target = units.find((u) => u.id === unitId);
      if (!target) return false;
      if (requesterUserId && target.ownerId !== requesterUserId) {
        throw new Error('Chỉ Chủ đơn vị mới có quyền xóa đơn vị!');
      }
      saveTestUnits(units.filter((u) => u.id !== unitId));
      saveTestMembers(loadTestMembers().filter((m) => m.unitId !== unitId));
      const ls = getStorage();
      if (ls) {
        try {
          ls.removeItem(`${TEST_UNIT_STATE_PREFIX}${unitId}`);
        } catch {
          // Ignore
        }
      }
      clearCachedUnitState(unitId);
      return true;
    }

    const { error } = await supabase.rpc('delete_unit', {
      p_unit_id: unitId,
    });
    if (error) {
      throw new Error(error.message || 'Không thể xóa đơn vị');
    }
    clearCachedUnitState(unitId);
    return true;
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

  async fetchUnitUpdatedAt(unitId: string): Promise<string | null> {
    if (IS_TEST_MODE) return null;
    try {
      const { data, error } = await supabase
        .from('unit_states')
        .select('updated_at')
        .eq('unit_id', unitId)
        .maybeSingle();
      if (error || !data) return null;
      return (data as { updated_at?: string }).updated_at || null;
    } catch {
      return null;
    }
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

    try {
      const { data, error } = await supabase
        .from('unit_states')
        .select('state_json')
        .eq('unit_id', unitId)
        .maybeSingle();

      if (error || !data?.state_json) {
        return readCachedUnitState(unitId);
      }
      const candidate = data.state_json as Partial<AppState>;
      if (!Array.isArray(candidate.personnel) || !Array.isArray(candidate.sheets)) {
        return readCachedUnitState(unitId);
      }
      const parsed: AppState = {
        personnel: candidate.personnel,
        sheets: candidate.sheets,
        activeSheetId:
          candidate.activeSheetId ||
          candidate.sheets[candidate.sheets.length - 1]?.id ||
          'T12_2026',
        adminPass: candidate.adminPass || DEFAULT_ADMIN_PASS,
        dec19LockedPatched: candidate.dec19LockedPatched,
      };
      cacheUnitState(unitId, parsed);
      return parsed;
    } catch {
      return readCachedUnitState(unitId);
    }
  },

  async saveUnitState(unitId: string, state: AppState): Promise<boolean> {
    cacheUnitState(unitId, state);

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

    try {
      const { error } = await supabase.from('unit_states').upsert(
        {
          unit_id: unitId,
          state_json: state,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'unit_id' }
      );
      return !error;
    } catch {
      return false;
    }
  },

  subscribeUnitState(
    unitId: string,
    onUpdate: (state: AppState) => void
  ): () => void {
    if (IS_TEST_MODE) {
      if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') {
        return () => {};
      }
      const key = `${TEST_UNIT_STATE_PREFIX}${unitId}`;
      const handleStorage = (ev: StorageEvent) => {
        if (ev.key !== key || !ev.newValue) return;
        try {
          const candidate = JSON.parse(ev.newValue) as Partial<AppState>;
          if (!Array.isArray(candidate.personnel) || !Array.isArray(candidate.sheets)) {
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
        } catch {
          // Ignore invalid JSON
        }
      };
      window.addEventListener('storage', handleStorage);
      return () => {
        window.removeEventListener('storage', handleStorage);
      };
    }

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
          const nextState: AppState = {
            personnel: candidate.personnel,
            sheets: candidate.sheets,
            activeSheetId:
              candidate.activeSheetId ||
              candidate.sheets[candidate.sheets.length - 1]?.id ||
              'T12_2026',
            adminPass: candidate.adminPass || DEFAULT_ADMIN_PASS,
            dec19LockedPatched: candidate.dec19LockedPatched,
          };
          cacheUnitState(unitId, nextState);
          onUpdate(nextState);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  },
};
