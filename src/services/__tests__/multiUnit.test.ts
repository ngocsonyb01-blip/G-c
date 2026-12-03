import { beforeEach, describe, expect, it } from 'vitest';
import { authService } from '../auth.service';
import { unitService } from '../unit.service';
import { DEFAULT_ADMIN_PASS } from '../../data/constants';
import { AppState } from '../../types/duty.types';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    key: (i: number) => Array.from(store.keys())[i] ?? null,
    removeItem: (k: string) => {
      store.delete(k);
    },
    setItem: (k: string, v: string) => {
      store.set(k, String(v));
    },
  };
}

function makeSampleState(personName: string): AppState {
  return {
    personnel: [{ name: personName, fullName: personName, active: true }],
    sheets: [
      {
        id: 'T12_2026',
        monthNum: 12,
        year: 2026,
        name: 'Tháng 12/2026',
        shortName: 'T12',
        participants: [personName],
        days: [
          {
            date: '2026-12-20',
            shifts: [
              { assigned: personName, actual: personName },
              { assigned: personName, actual: personName },
              { assigned: personName, actual: personName },
              { assigned: personName, actual: personName },
              { assigned: personName, actual: personName },
              { assigned: personName, actual: personName },
            ],
          },
        ],
      },
    ],
    activeSheetId: 'T12_2026',
    adminPass: DEFAULT_ADMIN_PASS,
  };
}

describe('Multi-Unit & Account Linking Sandbox', () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: createMemoryStorage(),
      configurable: true,
      writable: true,
    });
  });

  it('đăng ký email, liên kết Google & Facebook rồi đăng nhập lại bằng phương thức nào cũng vào cùng 1 tài khoản', async () => {
    const reg = await authService.signUpWithEmail(
      'ngocson@donvi.vn',
      '123456',
      'Đoàn Ngọc Sơn'
    );
    expect(reg.ok).toBe(true);
    expect(reg.profile).toBeTruthy();
    const uid = reg.profile!.id;

    const linkG = await authService.linkProvider('google');
    expect(linkG.ok).toBe(true);
    expect(linkG.profile?.linkedProviders).toContain('google');

    const linkFb = await authService.linkProvider('facebook');
    expect(linkFb.ok).toBe(true);
    expect(linkFb.profile?.linkedProviders).toContain('facebook');

    await authService.signOut();
    expect(await authService.getSessionProfile()).toBeNull();

    const viaGoogle = await authService.signInWithOAuth('google');
    expect(viaGoogle.ok).toBe(true);
    expect(viaGoogle.profile?.id).toBe(uid);

    await authService.signOut();

    const viaFb = await authService.signInWithOAuth('facebook');
    expect(viaFb.ok).toBe(true);
    expect(viaFb.profile?.id).toBe(uid);

    await authService.signOut();

    const viaEmail = await authService.signInWithEmail('ngocson@donvi.vn', '123456');
    expect(viaEmail.ok).toBe(true);
    expect(viaEmail.profile?.id).toBe(uid);
  });

  it('tách biệt dữ liệu giữa các đơn vị và cho phép thành viên tham gia bằng mã mời', async () => {
    const u1 = (await authService.signUpWithEmail('admin@a.vn', '123456', 'Admin A')).profile!;
    const unitA = await unitService.createUnit(u1.id, 'Đơn vị A', makeSampleState('N.V.An'));
    const unitB = await unitService.createUnit(u1.id, 'Đơn vị B', makeSampleState('T.V.Bình'));

    expect(unitA.role).toBe('admin');
    expect(unitA.unitId).not.toBe(unitB.unitId);

    const stateA = await unitService.loadUnitState(unitA.unitId);
    const stateB = await unitService.loadUnitState(unitB.unitId);
    expect(stateA?.personnel[0].name).toBe('N.V.An');
    expect(stateB?.personnel[0].name).toBe('T.V.Bình');

    const u2 = (await authService.signUpWithEmail('member@a.vn', '123456', 'Thành viên')).profile!;
    const joined = await unitService.joinUnitByCode(u2.id, unitA.inviteCode);
    expect(joined.unitId).toBe(unitA.unitId);
    expect(joined.role).toBe('member');

    const updated = await unitService.updateMemberLinkedPerson(unitA.unitId, u2.id, 'N.V.An');
    expect(updated).toBe(true);
    const listU2 = await unitService.listUserUnits(u2.id);
    expect(listU2.length).toBe(1);
    expect(listU2[0].linkedPersonName).toBe('N.V.An');
  });
});
