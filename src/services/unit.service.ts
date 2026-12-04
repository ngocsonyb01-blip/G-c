import { DEFAULT_ADMIN_PASS } from '../data/constants';
import {
  AppState,
  UnitAccessCode,
  UnitInvitation,
  UnitMemberRecord,
  UnitMembership,
  UnitRole,
} from '../types/duty.types';
import { authService } from './auth.service';
import { supabase } from './supabase.client';

const IS_TEST_MODE =
  import.meta.env.VITE_TEST_MODE === 'true' || import.meta.env.MODE === 'test';

const TEST_UNITS_KEY = 'gac_test_units_v1';
const TEST_MEMBERS_KEY = 'gac_test_unit_members_v1';
const TEST_INVITATIONS_KEY = 'gac_test_unit_invitations_v1';
const TEST_ACCESS_CODES_KEY = 'gac_test_access_codes_v1';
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
  accountCode?: string;
  isGuest?: boolean;
  isHidden?: boolean;
  accessCode?: string;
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

function loadTestInvitations(): UnitInvitation[] {
  const ls = getStorage();
  if (!ls) return [];
  try {
    const raw = ls.getItem(TEST_INVITATIONS_KEY);
    return raw ? (JSON.parse(raw) as UnitInvitation[]) : [];
  } catch {
    return [];
  }
}

function saveTestInvitations(invites: UnitInvitation[]): void {
  const ls = getStorage();
  if (!ls) return;
  try {
    ls.setItem(TEST_INVITATIONS_KEY, JSON.stringify(invites));
  } catch {
    // Ignore storage errors
  }
}

function loadTestAccessCodes(): UnitAccessCode[] {
  const ls = getStorage();
  if (!ls) return [];
  try {
    const raw = ls.getItem(TEST_ACCESS_CODES_KEY);
    return raw ? (JSON.parse(raw) as UnitAccessCode[]) : [];
  } catch {
    return [];
  }
}

function saveTestAccessCodes(codes: UnitAccessCode[]): void {
  const ls = getStorage();
  if (!ls) return;
  try {
    ls.setItem(TEST_ACCESS_CODES_KEY, JSON.stringify(codes));
  } catch {
    // Ignore storage errors
  }
}

function generateAccessCode(): string {
  return String(10000 + Math.floor(Math.random() * 90000));
}

function normalizeAccessCode(raw: string): string {
  const digitsOnly = raw.trim().replace(/\s+/g, '');
  if (/^\d+$/.test(digitsOnly)) {
    return digitsOnly;
  }
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function resolveSandboxCallerAccount(
  userId: string
): { isAnonymous: boolean; email: string } {
  const ls = getStorage();
  if (!ls) return { isAnonymous: true, email: '' };
  try {
    const raw = ls.getItem('gac_test_accounts_v1');
    if (!raw) return { isAnonymous: true, email: '' };
    const accounts = JSON.parse(raw) as Array<{
      id: string;
      email?: string;
      linkedProviders?: string[];
      oauthEmails?: Record<string, string>;
    }>;
    const acc = accounts.find((a) => a.id === userId);
    if (!acc) return { isAnonymous: true, email: '' };
    const hasProviders = (acc.linkedProviders?.length || 0) > 0;
    const isAnon = !hasProviders && !acc.email;
    const email = acc.email || acc.oauthEmails?.google || '';
    return { isAnonymous: isAnon, email };
  } catch {
    return { isAnonymous: true, email: '' };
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
      shortNameMigrated: parsed.shortNameMigrated,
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
            isGuest: Boolean(m.isGuest),
            isHidden: Boolean(m.isHidden),
          } as UnitMembership;
        })
        .filter((x): x is UnitMembership => Boolean(x));
    }

    const { data, error } = await supabase
      .from('unit_members')
      .select(
        'unit_id, role, linked_person_name, is_guest, is_hidden, units(id, name, invite_code, owner_id)'
      )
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
          isGuest: Boolean((row as { is_guest?: boolean }).is_guest),
          isHidden: Boolean((row as { is_hidden?: boolean }).is_hidden),
        } as UnitMembership;
      })
      .filter((x): x is UnitMembership => Boolean(x));
  },

  async createUnit(
    userId: string,
    unitName: string,
    initialState: AppState,
    ownerInfo?: {
      displayName?: string;
      email?: string;
      accountCode?: string;
      linkedPersonName?: string;
    }
  ): Promise<UnitMembership> {
    const cleanName = unitName.trim();
    if (!cleanName) {
      throw new Error('Vui lòng nhập tên nhóm gác!');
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
        displayName: ownerInfo?.displayName || 'Quản trị viên',
        email: ownerInfo?.email || '',
        accountCode: ownerInfo?.accountCode,
        isGuest: false,
        isHidden: false,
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
        isGuest: false,
        isHidden: false,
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
      throw new Error(error?.message || 'Không thể tạo nhóm gác mới');
    }
    const created = data as UnitMembership;
    cacheUnitState(created.unitId, initialState);
    return created;
  },

  async joinUnitByCode(
    userId: string,
    inviteCode: string,
    memberInfo?: { displayName?: string; email?: string; accountCode?: string }
  ): Promise<UnitMembership> {
    const normalized = inviteCode.trim().toUpperCase();
    if (!normalized) {
      throw new Error('Vui lòng nhập mã nhóm gác!');
    }

    if (IS_TEST_MODE) {
      const units = loadTestUnits();
      const target = units.find((u) => u.inviteCode.toUpperCase() === normalized);
      if (!target) {
        throw new Error('Mã nhóm gác không tồn tại!');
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
          accountCode: memberInfo?.accountCode,
          isGuest: false,
          isHidden: false,
          joinedAt: new Date().toISOString(),
        };
        members.push(existing);
        saveTestMembers(members);
      } else if (existing.isHidden) {
        existing.isHidden = false;
        saveTestMembers(members);
      }
      return {
        unitId: target.id,
        unitName: target.name,
        inviteCode: target.inviteCode,
        role: existing.role,
        linkedPersonName: existing.linkedPersonName,
        isOwner: target.ownerId === userId,
        isGuest: Boolean(existing.isGuest),
        isHidden: Boolean(existing.isHidden),
      };
    }

    const { data, error } = await supabase.rpc('join_unit_by_code', {
      p_invite_code: normalized,
      p_linked_person_name: null,
      p_display_name: memberInfo?.displayName || null,
      p_email: memberInfo?.email || null,
    });
    if (error || !data) {
      throw new Error(error?.message || 'Mã nhóm không hợp lệ');
    }
    return data as UnitMembership;
  },

  async inviteMember(
    unitId: string,
    inviter: { userId: string; fullName: string },
    query: string
  ): Promise<UnitInvitation> {
    const clean = query.trim();
    if (!clean) {
      throw new Error('Vui lòng nhập Gmail hoặc mã định danh tài khoản!');
    }

    if (IS_TEST_MODE) {
      const unit = loadTestUnits().find((u) => u.id === unitId);
      if (!unit) throw new Error('Nhóm gác không tồn tại!');

      const foundAcc = authService.findSandboxAccountByQuery(clean);
      const upper = clean.toUpperCase();
      if (upper.startsWith('TK-') && !foundAcc) {
        throw new Error('Không tìm thấy tài khoản với mã định danh này!');
      }
      if (!foundAcc && !clean.includes('@')) {
        throw new Error('Vui lòng nhập đúng Gmail hoặc mã định danh (vd: TK-XXXXXX)!');
      }

      const targetEmail = (foundAcc?.email || clean).trim().toLowerCase();
      const targetUserId = foundAcc?.id;
      const targetAccountCode = foundAcc?.accountCode;

      const members = loadTestMembers().filter((m) => m.unitId === unitId);
      if (
        members.some(
          (m) =>
            (targetUserId && m.userId === targetUserId) ||
            (targetEmail && (m.email || '').toLowerCase() === targetEmail)
        )
      ) {
        throw new Error('Tài khoản này đã ở trong nhóm gác!');
      }

      const invites = loadTestInvitations();
      const alreadyPending = invites.some(
        (i) =>
          i.unitId === unitId &&
          i.status === 'pending' &&
          ((targetUserId && i.targetUserId === targetUserId) ||
            (targetEmail && (i.targetEmail || '').toLowerCase() === targetEmail))
      );
      if (alreadyPending) {
        throw new Error('Đã gửi lời mời cho tài khoản này trước đó!');
      }

      const created: UnitInvitation = {
        id: `inv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        unitId,
        unitName: unit.name,
        invitedByUserId: inviter.userId,
        invitedByName: inviter.fullName || 'Quản trị viên',
        targetUserId,
        targetEmail,
        targetAccountCode,
        status: 'pending',
        createdAt: new Date().toISOString(),
      };
      invites.unshift(created);
      saveTestInvitations(invites);
      return created;
    }

    const { data, error } = await supabase.rpc('invite_user_to_unit', {
      p_unit_id: unitId,
      p_query: clean,
    });
    if (error || !data) {
      throw new Error(error?.message || 'Không thể gửi lời mời');
    }
    return data as UnitInvitation;
  },

  async listUnitPendingInvitations(unitId: string): Promise<UnitInvitation[]> {
    if (IS_TEST_MODE) {
      return loadTestInvitations().filter(
        (i) => i.unitId === unitId && i.status === 'pending'
      );
    }

    const { data, error } = await supabase
      .from('unit_invitations')
      .select(
        'id, unit_id, invited_by, invited_by_name, target_user_id, target_email, target_account_code, status, created_at, units(name)'
      )
      .eq('unit_id', unitId)
      .eq('status', 'pending')
      .order('created_at', { ascending: false });

    if (error || !data) return [];
    return data.map((row) => {
      const r = row as {
        id: string;
        unit_id: string;
        invited_by: string;
        invited_by_name?: string | null;
        target_user_id?: string | null;
        target_email?: string | null;
        target_account_code?: string | null;
        status: 'pending' | 'accepted' | 'declined';
        created_at: string;
        units?: { name?: string } | { name?: string }[] | null;
      };
      const uName = Array.isArray(r.units) ? r.units[0]?.name : r.units?.name;
      return {
        id: r.id,
        unitId: r.unit_id,
        unitName: uName || 'Nhóm gác',
        invitedByUserId: r.invited_by,
        invitedByName: r.invited_by_name || 'Quản trị viên',
        targetUserId: r.target_user_id || undefined,
        targetEmail: r.target_email || undefined,
        targetAccountCode: r.target_account_code || undefined,
        status: r.status,
        createdAt: r.created_at,
      };
    });
  },

  async listUserPendingInvitations(user: {
    id: string;
    email: string;
    accountCode: string;
    linkedEmails?: string[];
  }): Promise<UnitInvitation[]> {
    if (IS_TEST_MODE) {
      const lowerEmails = new Set(
        [user.email, ...(user.linkedEmails || [])]
          .filter(Boolean)
          .map((e) => e.trim().toLowerCase())
      );
      const upperCode = user.accountCode.trim().toUpperCase();
      const units = loadTestUnits();
      const existingUnitIds = new Set(
        loadTestMembers()
          .filter((m) => m.userId === user.id)
          .map((m) => m.unitId)
      );
      return loadTestInvitations()
        .filter((i) => {
          if (i.status !== 'pending') return false;
          if (!units.some((u) => u.id === i.unitId)) return false;
          if (existingUnitIds.has(i.unitId)) return false;
          if (i.targetUserId && i.targetUserId === user.id) return true;
          if (
            i.targetAccountCode &&
            i.targetAccountCode.trim().toUpperCase() === upperCode
          ) {
            return true;
          }
          if (i.targetEmail && lowerEmails.has(i.targetEmail.trim().toLowerCase())) {
            return true;
          }
          return false;
        })
        .map((i) => ({
          ...i,
          unitName: units.find((u) => u.id === i.unitId)?.name || i.unitName,
        }));
    }

    const { data, error } = await supabase.rpc('list_my_pending_invitations');
    if (error || !Array.isArray(data)) return [];
    return data as UnitInvitation[];
  },

  async respondToInvitation(
    invitationId: string,
    accept: boolean,
    user: { id: string; fullName: string; email: string; accountCode: string }
  ): Promise<UnitMembership | null> {
    if (IS_TEST_MODE) {
      const invites = loadTestInvitations();
      const idx = invites.findIndex((i) => i.id === invitationId);
      if (idx < 0 || invites[idx].status !== 'pending') {
        throw new Error('Lời mời không còn hiệu lực hoặc đã được xử lý!');
      }
      const inv = invites[idx];
      if (!accept) {
        invites[idx] = { ...inv, status: 'declined' };
        saveTestInvitations(invites);
        return null;
      }

      const unit = loadTestUnits().find((u) => u.id === inv.unitId);
      if (!unit) {
        throw new Error('Nhóm gác không còn tồn tại!');
      }

      const members = loadTestMembers();
      let existing = members.find(
        (m) => m.unitId === unit.id && m.userId === user.id
      );
      if (!existing) {
        existing = {
          unitId: unit.id,
          userId: user.id,
          role: 'member',
          displayName: user.fullName || 'Thành viên',
          email: user.email || '',
          accountCode: user.accountCode,
          isGuest: false,
          isHidden: false,
          joinedAt: new Date().toISOString(),
        };
        members.push(existing);
        saveTestMembers(members);
      } else {
        existing.isHidden = false;
        saveTestMembers(members);
      }

      invites[idx] = { ...inv, status: 'accepted', targetUserId: user.id };
      saveTestInvitations(invites);

      return {
        unitId: unit.id,
        unitName: unit.name,
        inviteCode: unit.inviteCode,
        role: existing.role,
        linkedPersonName: existing.linkedPersonName,
        isOwner: unit.ownerId === user.id,
        isGuest: Boolean(existing.isGuest),
        isHidden: Boolean(existing.isHidden),
      };
    }

    const { data, error } = await supabase.rpc('respond_unit_invitation', {
      p_invitation_id: invitationId,
      p_accept: accept,
      p_display_name: user.fullName || null,
      p_email: user.email || null,
    });
    if (error) {
      throw new Error(error.message || 'Không thể xử lý lời mời');
    }
    return accept ? (data as UnitMembership) : null;
  },

  async cancelInvitation(invitationId: string): Promise<boolean> {
    if (IS_TEST_MODE) {
      const invites = loadTestInvitations();
      const next = invites.filter((i) => i.id !== invitationId);
      saveTestInvitations(next);
      return next.length < invites.length;
    }

    const { error } = await supabase.rpc('cancel_unit_invitation', {
      p_invitation_id: invitationId,
    });
    return !error;
  },

  async setMyUnitIdentity(
    unitId: string,
    userId: string,
    linkedPersonName: string | null,
    isGuest: boolean
  ): Promise<boolean> {
    const clean = isGuest ? null : linkedPersonName?.trim() || null;

    if (IS_TEST_MODE) {
      const members = loadTestMembers();
      const idx = members.findIndex(
        (m) => m.unitId === unitId && m.userId === userId
      );
      if (idx < 0) return false;
      members[idx].linkedPersonName = clean || undefined;
      members[idx].isGuest = isGuest;
      saveTestMembers(members);
      return true;
    }

    const { error } = await supabase.rpc('set_my_unit_identity', {
      p_unit_id: unitId,
      p_linked_person_name: clean,
      p_is_guest: isGuest,
    });
    return !error;
  },

  async adminAssignMemberPerson(
    unitId: string,
    targetUserId: string,
    linkedPersonName: string | null,
    isGuest = false
  ): Promise<boolean> {
    const clean = isGuest ? null : linkedPersonName?.trim() || null;

    if (IS_TEST_MODE) {
      const members = loadTestMembers();
      const idx = members.findIndex(
        (m) => m.unitId === unitId && m.userId === targetUserId
      );
      if (idx < 0) return false;
      members[idx].linkedPersonName = clean || undefined;
      members[idx].isGuest = isGuest;
      saveTestMembers(members);
      return true;
    }

    const { error } = await supabase.rpc('admin_assign_member_person', {
      p_unit_id: unitId,
      p_target_user_id: targetUserId,
      p_linked_person_name: clean,
      p_is_guest: isGuest,
    });
    return !error;
  },

  async setUnitHidden(
    unitId: string,
    userId: string,
    hidden: boolean
  ): Promise<boolean> {
    if (IS_TEST_MODE) {
      const members = loadTestMembers();
      const idx = members.findIndex(
        (m) => m.unitId === unitId && m.userId === userId
      );
      if (idx < 0) return false;
      members[idx].isHidden = hidden;
      saveTestMembers(members);
      return true;
    }

    const { error } = await supabase.rpc('set_unit_hidden', {
      p_unit_id: unitId,
      p_hidden: hidden,
    });
    return !error;
  },

  async listUnitMembers(unitId: string): Promise<UnitMemberRecord[]> {
    if (IS_TEST_MODE) {
      const units = loadTestUnits();
      const targetUnit = units.find((u) => u.id === unitId);
      const members = loadTestMembers().filter((m) => m.unitId === unitId);
      return members.map((m) => ({
        userId: m.userId,
        accountCode: m.accountCode,
        email: m.email || '',
        displayName: m.displayName || m.email || 'Thành viên',
        role: m.role,
        linkedPersonName: m.linkedPersonName,
        isOwner: targetUnit?.ownerId === m.userId,
        isGuest: Boolean(m.isGuest),
        isVerifiedAccount: !m.accessCode || Boolean(m.email),
        joinedAt: m.joinedAt,
      }));
    }

    const [{ data: unitRow }, { data, error }] = await Promise.all([
      supabase.from('units').select('owner_id').eq('id', unitId).maybeSingle(),
      supabase
        .from('unit_members')
        .select(
          'user_id, role, linked_person_name, display_name, email, is_guest, access_code, joined_at'
        )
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
        is_guest?: boolean;
        access_code?: string | null;
        joined_at?: string;
      };
      return {
        userId: r.user_id,
        email: r.email || '',
        displayName: r.display_name || r.email || 'Thành viên',
        role: r.role,
        linkedPersonName: r.linked_person_name || undefined,
        isOwner: ownerId === r.user_id,
        isGuest: Boolean(r.is_guest),
        isVerifiedAccount: !r.access_code || Boolean(r.email),
        joinedAt: r.joined_at,
      };
    });
  },

  async renameUnit(unitId: string, newName: string): Promise<string> {
    const clean = newName.trim();
    if (!clean) {
      throw new Error('Tên nhóm gác không được để trống!');
    }

    if (IS_TEST_MODE) {
      const units = loadTestUnits();
      const idx = units.findIndex((u) => u.id === unitId);
      if (idx < 0) throw new Error('Không tìm thấy nhóm gác!');
      units[idx].name = clean;
      saveTestUnits(units);
      return clean;
    }

    const { data, error } = await supabase.rpc('rename_unit', {
      p_unit_id: unitId,
      p_name: clean,
    });
    if (error) {
      throw new Error(error.message || 'Không thể đổi tên nhóm gác');
    }
    return (data as string) || clean;
  },

  async regenerateInviteCode(unitId: string): Promise<string> {
    const newCode = generateInviteCode();

    if (IS_TEST_MODE) {
      const units = loadTestUnits();
      const idx = units.findIndex((u) => u.id === unitId);
      if (idx < 0) throw new Error('Không tìm thấy nhóm gác!');
      units[idx].inviteCode = newCode;
      saveTestUnits(units);
      return newCode;
    }

    const { data, error } = await supabase.rpc('regenerate_unit_invite_code', {
      p_unit_id: unitId,
      p_new_code: newCode,
    });
    if (error) {
      throw new Error(error.message || 'Không thể tạo mã nhóm mới');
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
        throw new Error('Không thể hạ quyền của Người lập nhóm!');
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
          throw new Error('Nhóm gác phải giữ lại ít nhất 1 Quản trị viên!');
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

  async removeOrLeaveUnit(
    unitId: string,
    targetUserId: string,
    requesterUserId?: string
  ): Promise<boolean> {
    if (IS_TEST_MODE) {
      const unit = loadTestUnits().find((u) => u.id === unitId);
      if (!unit) throw new Error('Nhóm gác không tồn tại!');
      const members = loadTestMembers();
      if (requesterUserId) {
        const requester = members.find(
          (m) => m.unitId === unitId && m.userId === requesterUserId
        );
        if (!requester || requester.role !== 'admin') {
          throw new Error('Thành viên không thể tự thoát nhóm; chỉ có thể Ẩn nhóm!');
        }
        if (targetUserId === requesterUserId && requester.role !== 'admin') {
          throw new Error('Thành viên không thể tự thoát nhóm; chỉ có thể Ẩn nhóm!');
        }
      }
      if (unit.ownerId === targetUserId) {
        throw new Error('Không thể xóa Người lập nhóm!');
      }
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
      throw new Error(error.message || 'Không thể xóa thành viên');
    }
    return true;
  },

  async deleteUnit(unitId: string, requesterUserId?: string): Promise<boolean> {
    if (IS_TEST_MODE) {
      const units = loadTestUnits();
      const target = units.find((u) => u.id === unitId);
      if (!target) return false;
      const members = loadTestMembers();
      if (requesterUserId) {
        const callerMember = members.find(
          (m) => m.unitId === unitId && m.userId === requesterUserId
        );
        const isAllowed =
          target.ownerId === requesterUserId || callerMember?.role === 'admin';
        if (!isAllowed) {
          throw new Error('Chỉ Quản trị viên mới có quyền xóa nhóm gác!');
        }
      }
      saveTestUnits(units.filter((u) => u.id !== unitId));
      saveTestMembers(members.filter((m) => m.unitId !== unitId));
      saveTestInvitations(loadTestInvitations().filter((i) => i.unitId !== unitId));
      saveTestAccessCodes(loadTestAccessCodes().filter((c) => c.unitId !== unitId));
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
      throw new Error(error.message || 'Không thể xóa nhóm gác');
    }
    clearCachedUnitState(unitId);
    return true;
  },

  async updateMemberLinkedPerson(
    unitId: string,
    userId: string,
    personName: string
  ): Promise<boolean> {
    return this.setMyUnitIdentity(unitId, userId, personName || null, false);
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
        shortNameMigrated: candidate.shortNameMigrated,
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
            shortNameMigrated: candidate.shortNameMigrated,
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
            shortNameMigrated: candidate.shortNameMigrated,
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

  async listUnitAccessCodes(
    unitId: string,
    requesterUserId?: string
  ): Promise<UnitAccessCode[]> {
    if (IS_TEST_MODE) {
      if (requesterUserId) {
        const caller = loadTestMembers().find(
          (m) => m.unitId === unitId && m.userId === requesterUserId
        );
        if (!caller || caller.role !== 'admin') {
          throw new Error('Chỉ Quản trị viên nhóm mới có quyền xem danh sách mã cấp!');
        }
      }
      return loadTestAccessCodes()
        .filter((c) => c.unitId === unitId)
        .sort((a, b) => a.personName.localeCompare(b.personName, 'vi'));
    }

    const { data, error } = await supabase.rpc('list_unit_access_codes', {
      p_unit_id: unitId,
    });
    if (error) {
      throw new Error(error.message || 'Không thể tải danh sách mã đăng nhập');
    }
    return Array.isArray(data) ? (data as UnitAccessCode[]) : [];
  },

  async issueUnitAccessCode(
    unitId: string,
    personName: string,
    requesterUserId: string,
    rotate = false
  ): Promise<UnitAccessCode> {
    const cleanPerson = personName.trim();
    if (!cleanPerson) {
      throw new Error('Tên quân nhân không hợp lệ.');
    }

    if (IS_TEST_MODE) {
      const members = loadTestMembers();
      const caller = members.find(
        (m) => m.unitId === unitId && m.userId === requesterUserId
      );
      if (!caller || caller.role !== 'admin') {
        throw new Error('Chỉ Quản trị viên nhóm mới có quyền cấp mã đăng nhập!');
      }

      const codes = loadTestAccessCodes();
      const existingIdx = codes.findIndex(
        (c) => c.unitId === unitId && c.personName === cleanPerson
      );
      if (existingIdx >= 0 && !rotate) {
        return codes[existingIdx];
      }

      const existingSet = new Set(codes.map((c) => normalizeAccessCode(c.code)));
      let nextCode = generateAccessCode();
      while (existingSet.has(normalizeAccessCode(nextCode))) {
        nextCode = generateAccessCode();
      }

      const now = new Date().toISOString();
      if (existingIdx >= 0 && rotate) {
        const oldCode = codes[existingIdx].code;
        saveTestMembers(
          members
            .filter(
              (m) =>
                !(
                  m.unitId === unitId &&
                  m.accessCode === oldCode &&
                  !m.email
                )
            )
            .map((m) =>
              m.unitId === unitId && m.accessCode === oldCode && m.email
                ? { ...m, accessCode: undefined }
                : m
            )
        );
        const updated: UnitAccessCode = {
          ...codes[existingIdx],
          code: nextCode,
          createdByUserId: requesterUserId,
          updatedAt: now,
        };
        const nextCodes = [...codes];
        nextCodes[existingIdx] = updated;
        saveTestAccessCodes(nextCodes);
        return updated;
      }

      const created: UnitAccessCode = {
        id: `ac_${Math.random().toString(36).slice(2, 10)}`,
        unitId,
        personName: cleanPerson,
        code: nextCode,
        createdByUserId: requesterUserId,
        createdAt: now,
        updatedAt: now,
      };
      saveTestAccessCodes([...codes, created]);
      return created;
    }

    let lastError: string | null = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      const candidateCode = generateAccessCode();
      const { data, error } = await supabase.rpc('issue_unit_access_code', {
        p_unit_id: unitId,
        p_person_name: cleanPerson,
        p_code: candidateCode,
        p_rotate: rotate,
      });
      if (!error && data) {
        return data as UnitAccessCode;
      }
      lastError = error?.message || 'Không thể cấp mã đăng nhập';
      if (!lastError.toLowerCase().includes('duplicate')) {
        break;
      }
    }
    throw new Error(lastError || 'Không thể cấp mã đăng nhập');
  },

  async revokeUnitAccessCode(
    unitId: string,
    personName: string,
    requesterUserId: string
  ): Promise<boolean> {
    const cleanPerson = personName.trim();
    if (IS_TEST_MODE) {
      const members = loadTestMembers();
      const caller = members.find(
        (m) => m.unitId === unitId && m.userId === requesterUserId
      );
      if (!caller || caller.role !== 'admin') {
        throw new Error('Chỉ Quản trị viên nhóm mới có quyền thu hồi mã!');
      }
      const codes = loadTestAccessCodes();
      const target = codes.find(
        (c) => c.unitId === unitId && c.personName === cleanPerson
      );
      if (!target) return false;
      saveTestAccessCodes(codes.filter((c) => c.id !== target.id));
      saveTestMembers(
        members
          .filter(
            (m) =>
              !(
                m.unitId === unitId &&
                m.accessCode === target.code &&
                !m.email
              )
          )
          .map((m) =>
            m.unitId === unitId && m.accessCode === target.code && m.email
              ? { ...m, accessCode: undefined }
              : m
          )
      );
      return true;
    }

    const { data, error } = await supabase.rpc('revoke_unit_access_code', {
      p_unit_id: unitId,
      p_person_name: cleanPerson,
    });
    if (error) {
      throw new Error(error.message || 'Không thể thu hồi mã đăng nhập');
    }
    return Boolean(data);
  },

  async renameUnitAccessCodePerson(
    unitId: string,
    oldName: string,
    newName: string,
    requesterUserId?: string
  ): Promise<void> {
    const cleanOld = oldName.trim();
    const cleanNew = newName.trim();
    if (!cleanOld || !cleanNew || cleanOld === cleanNew) return;

    if (IS_TEST_MODE) {
      const members = loadTestMembers();
      if (requesterUserId) {
        const caller = members.find(
          (m) => m.unitId === unitId && m.userId === requesterUserId
        );
        if (!caller || caller.role !== 'admin') return;
      }
      const now = new Date().toISOString();
      const codes = loadTestAccessCodes();
      saveTestAccessCodes(
        codes.map((c) =>
          c.unitId === unitId && c.personName === cleanOld
            ? { ...c, personName: cleanNew, updatedAt: now }
            : c
        )
      );
      saveTestMembers(
        members.map((m) =>
          m.unitId === unitId && m.accessCode && m.linkedPersonName === cleanOld
            ? { ...m, linkedPersonName: cleanNew, displayName: cleanNew }
            : m
        )
      );
      return;
    }

    const { error } = await supabase.rpc('rename_unit_access_code_person', {
      p_unit_id: unitId,
      p_old_name: cleanOld,
      p_new_name: cleanNew,
    });
    if (error) {
      throw new Error(error.message || 'Không thể đồng bộ tên cho mã đăng nhập');
    }
  },

  async redeemUnitAccessCode(rawCode: string, userId: string): Promise<UnitMembership> {
    const norm = normalizeAccessCode(rawCode);
    if (!norm) {
      throw new Error('Vui lòng nhập mã đăng nhập!');
    }

    if (IS_TEST_MODE) {
      const codeRow = loadTestAccessCodes().find(
        (c) => normalizeAccessCode(c.code) === norm
      );
      if (!codeRow) {
        throw new Error('Mã đăng nhập không đúng hoặc đã bị thu hồi!');
      }
      const unit = loadTestUnits().find((u) => u.id === codeRow.unitId);
      if (!unit) {
        throw new Error('Nhóm gác không còn tồn tại!');
      }
      const members = loadTestMembers();
      const existingIdx = members.findIndex(
        (m) => m.unitId === unit.id && m.userId === userId
      );
      const callerInfo = resolveSandboxCallerAccount(userId);
      const now = new Date().toISOString();
      let updatedMember: StoredTestMember;

      if (existingIdx >= 0) {
        const existing = members[existingIdx];
        const keepVerified = existing.role === 'admin' || !callerInfo.isAnonymous;
        updatedMember = {
          ...existing,
          linkedPersonName: codeRow.personName,
          displayName:
            existing.role === 'admin'
              ? existing.displayName || codeRow.personName
              : codeRow.personName,
          email: callerInfo.email || existing.email || '',
          isGuest: false,
          isHidden: false,
          accessCode: keepVerified ? undefined : codeRow.code,
        };
        const nextMembers = [...members];
        nextMembers[existingIdx] = updatedMember;
        saveTestMembers(nextMembers);
      } else {
        updatedMember = {
          unitId: unit.id,
          userId,
          role: 'member',
          linkedPersonName: codeRow.personName,
          displayName: codeRow.personName,
          email: callerInfo.email,
          isGuest: false,
          isHidden: false,
          accessCode: callerInfo.isAnonymous ? codeRow.code : undefined,
          joinedAt: now,
        };
        saveTestMembers([...members, updatedMember]);
      }

      return {
        unitId: unit.id,
        unitName: unit.name,
        inviteCode: unit.inviteCode,
        role: updatedMember.role,
        linkedPersonName: updatedMember.linkedPersonName,
        isOwner: unit.ownerId === userId,
        isGuest: false,
        isHidden: false,
      };
    }

    const { data, error } = await supabase.rpc('redeem_unit_access_code', {
      p_code: rawCode.trim(),
    });
    if (error || !data) {
      throw new Error(error?.message || 'Mã đăng nhập không đúng hoặc đã bị thu hồi.');
    }
    return data as UnitMembership;
  },

  async promoteVerifiedMember(userId: string, email: string): Promise<void> {
    if (IS_TEST_MODE) {
      const members = loadTestMembers();
      let changed = false;
      const next = members.map((m) => {
        if (m.userId !== userId) return m;
        changed = true;
        return {
          ...m,
          accessCode: undefined,
          email: email || m.email || '',
        };
      });
      if (changed) {
        saveTestMembers(next);
      }
      return;
    }

    try {
      await supabase.rpc('sync_verified_account_memberships');
    } catch {
      // Ignore sync errors
    }
  },
};
