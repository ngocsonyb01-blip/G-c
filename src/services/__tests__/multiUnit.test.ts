import { beforeEach, describe, expect, it } from 'vitest';
import { authService } from '../auth.service';
import { unitService } from '../unit.service';
import { DEFAULT_ADMIN_PASS } from '../../data/constants';
import { useDutyStore } from '../../store/useDutyStore';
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

  it('đăng ký email, liên kết Google (khác email) & Facebook rồi đăng nhập lại bằng phương thức nào cũng vào cùng 1 tài khoản', async () => {
    const reg = await authService.signUpWithEmail(
      'ngocson@donvi.vn',
      '123456',
      'Đoàn Ngọc Sơn'
    );
    expect(reg.ok).toBe(true);
    expect(reg.profile).toBeTruthy();
    const uid = reg.profile!.id;

    // Liên kết Google với email khác hẳn email gốc
    const linkG = await authService.linkProvider('google', 'son.personal@gmail.com');
    expect(linkG.ok).toBe(true);
    expect(linkG.profile?.linkedProviders).toContain('google');
    expect(linkG.profile?.providerEmails?.google).toBe('son.personal@gmail.com');

    const linkFb = await authService.linkProvider('facebook', 'son.fb@facebook.com');
    expect(linkFb.ok).toBe(true);
    expect(linkFb.profile?.linkedProviders).toContain('facebook');

    await authService.signOut();
    expect(await authService.getSessionProfile()).toBeNull();

    const viaGoogle = await authService.signInWithOAuth('google', 'son.personal@gmail.com');
    expect(viaGoogle.ok).toBe(true);
    expect(viaGoogle.profile?.id).toBe(uid);

    await authService.signOut();

    const viaFb = await authService.signInWithOAuth('facebook', 'son.fb@facebook.com');
    expect(viaFb.ok).toBe(true);
    expect(viaFb.profile?.id).toBe(uid);

    await authService.signOut();

    const viaEmail = await authService.signInWithEmail('ngocson@donvi.vn', '123456');
    expect(viaEmail.ok).toBe(true);
    expect(viaEmail.profile?.id).toBe(uid);
  });

  it('đăng nhập Google trước rồi gắn thêm Email/Mật khẩu & Facebook, hủy liên kết Google vẫn vào bằng Email/Facebook', async () => {
    const firstGoogle = await authService.signInWithOAuth(
      'google',
      'googlefirst@gmail.com',
      'Người Dùng Mới'
    );
    expect(firstGoogle.ok).toBe(true);
    const uid = firstGoogle.profile!.id;

    const attachEmail = await authService.setOrUpdateEmailPassword(
      'primary@donvi.vn',
      'secret99'
    );
    expect(attachEmail.ok).toBe(true);
    expect(attachEmail.profile?.linkedProviders).toContain('email');

    const linkFb = await authService.linkProvider('facebook', 'fb.extra@fb.com');
    expect(linkFb.ok).toBe(true);

    const unlinkG = await authService.unlinkProvider('google');
    expect(unlinkG.ok).toBe(true);
    expect(unlinkG.profile?.linkedProviders).not.toContain('google');

    await authService.signOut();

    const viaEmail = await authService.signInWithEmail('primary@donvi.vn', 'secret99');
    expect(viaEmail.ok).toBe(true);
    expect(viaEmail.profile?.id).toBe(uid);

    await authService.signOut();

    const viaFb = await authService.signInWithOAuth('facebook', 'fb.extra@fb.com');
    expect(viaFb.ok).toBe(true);
    expect(viaFb.profile?.id).toBe(uid);
  });

  it('từ chối liên kết trùng tài khoản Google/Facebook của người khác và giữ lại ít nhất 1 phương thức', async () => {
    await authService.signUpWithEmail('user1@donvi.vn', '123456', 'User 1');
    const g1 = await authService.linkProvider('google', 'shared@gmail.com');
    expect(g1.ok).toBe(true);
    await authService.signOut();

    // Không cho hủy khi chỉ còn 1 phương thức
    await authService.signInWithOAuth('google', 'onlygoogle@gmail.com', 'Only Google');
    const cantUnlinkLast = await authService.unlinkProvider('google');
    expect(cantUnlinkLast.ok).toBe(false);

    // Không cho User 2 liên kết cùng Google của User 1
    await authService.signOut();
    await authService.signUpWithEmail('user2@donvi.vn', '123456', 'User 2');
    const dupLink = await authService.linkProvider('google', 'shared@gmail.com');
    expect(dupLink.ok).toBe(false);
  });

  it('quản trị đơn vị: tạo, tham gia, đổi tên, đổi mã mời, phân quyền, bảo vệ chủ đơn vị và rời/xóa đơn vị', async () => {
    const u1 = (await authService.signUpWithEmail('admin@a.vn', '123456', 'Admin A')).profile!;
    const unitA = await unitService.createUnit(u1.id, 'Đơn vị A', makeSampleState('N.V.An'), {
      displayName: u1.fullName,
      email: u1.email,
    });
    const unitB = await unitService.createUnit(u1.id, 'Đơn vị B', makeSampleState('T.V.Bình'), {
      displayName: u1.fullName,
      email: u1.email,
    });

    expect(unitA.role).toBe('admin');
    expect(unitA.isOwner).toBe(true);
    expect(unitA.unitId).not.toBe(unitB.unitId);

    const renamed = await unitService.renameUnit(unitA.unitId, 'Trạm K5 Mới');
    expect(renamed).toBe('Trạm K5 Mới');

    const oldInvite = unitA.inviteCode;
    const newInvite = await unitService.regenerateInviteCode(unitA.unitId);
    expect(newInvite).not.toBe(oldInvite);

    const u2 = (await authService.signUpWithEmail('member@a.vn', '123456', 'Thành viên')).profile!;
    await expect(unitService.joinUnitByCode(u2.id, oldInvite)).rejects.toThrow();

    const joined = await unitService.joinUnitByCode(u2.id, newInvite, {
      displayName: u2.fullName,
      email: u2.email,
    });
    expect(joined.unitId).toBe(unitA.unitId);
    expect(joined.role).toBe('member');

    await unitService.updateMemberLinkedPerson(unitA.unitId, u2.id, 'N.V.An');
    await unitService.updateMemberRole(unitA.unitId, u2.id, 'admin');

    const members = await unitService.listUnitMembers(unitA.unitId);
    expect(members.length).toBe(2);
    expect(members.find((m) => m.userId === u2.id)?.role).toBe('admin');

    // Chủ đơn vị không bị hạ quyền hoặc bị xóa
    await expect(unitService.updateMemberRole(unitA.unitId, u1.id, 'member')).rejects.toThrow();
    await expect(unitService.removeOrLeaveUnit(unitA.unitId, u1.id)).rejects.toThrow();

    // Thành viên có thể rời đơn vị
    await unitService.removeOrLeaveUnit(unitA.unitId, u2.id);
    expect((await unitService.listUnitMembers(unitA.unitId)).length).toBe(1);

    // Chủ đơn vị xóa đơn vị B
    await unitService.deleteUnit(unitB.unitId, u1.id);
    const u1Units = await unitService.listUserUnits(u1.id);
    expect(u1Units.length).toBe(1);
    expect(u1Units[0].unitName).toBe('Trạm K5 Mới');
  });

  it('luồng dữ liệu Store: đổi đơn vị reset schedulerDraft, importBackupJSON cô lập đơn vị, lưu thông báo đúng key, chặn Admin(0) khi dùng đa đơn vị', async () => {
    // Seed dữ liệu legacy giả để đảm bảo không bị ghi đè khi import/reset trong đơn vị
    localStorage.setItem('cham_cong_cat_gac_test_v1', JSON.stringify(makeSampleState('Legacy.Keep')));

    const stopAuth = useDutyStore.getState().initAuthAndUnits();

    try {
      await useDutyStore.getState().registerWithEmail('owner@donvi.vn', '123456', 'Trưởng Ca');
      await new Promise((r) => setTimeout(r, 20));

      expect(await useDutyStore.getState().createUnit('Đơn vị 1', false)).toBe(true);
      const u1Id = useDutyStore.getState().activeUnitId!;
      expect(u1Id).toBeTruthy();
      expect(useDutyStore.getState().personnel.map((p) => p.name)).toEqual(['T.Ca']);

      // Chuyển sang đơn vị thứ 2 với quân số khác -> schedulerDraft phải cập nhật theo đơn vị 2
      expect(await useDutyStore.getState().createUnit('Đơn vị 2', false)).toBe(true);
      expect(useDutyStore.getState().addNewPerson('N.V.Cường', 'Nguyễn Văn Cường')).toBe(true);
      await useDutyStore.getState().switchUnit(u1Id);
      expect(useDutyStore.getState().schedulerDraft.selectedPersonnel).toEqual(['T.Ca']);

      // Import backup vào đơn vị 1 KHÔNG làm hỏng dữ liệu legacy
      const backupOk = useDutyStore
        .getState()
        .importBackupJSON(JSON.stringify(makeSampleState('Imported.Unit1')));
      expect(backupOk).toBe(true);
      expect(useDutyStore.getState().personnel[0].name).toBe('Imported.Unit1');
      const legacyAfter = JSON.parse(localStorage.getItem('cham_cong_cat_gac_test_v1')!) as AppState;
      expect(legacyAfter.personnel[0].name).toBe('Legacy.Keep');

      // Chặn đăng nhập Admin (0) kiểu cũ khi đang dùng tài khoản đa đơn vị
      expect(useDutyStore.getState().submitAdminLogin('0', 'K5')).toBe(false);

      // Notification persistence theo key authUserId_unitId
      const notifKey = `${useDutyStore.getState().authUser!.id}_${u1Id}`;
      localStorage.setItem(
        `gac_notif_inbox_v1_${notifKey}`,
        JSON.stringify([
          {
            id: 'n1',
            title: 'Test',
            body: 'Body',
            createdAt: new Date().toISOString(),
            read: false,
          },
        ])
      );
      await useDutyStore.getState().switchUnit(u1Id);
      expect(useDutyStore.getState().notifications.length).toBe(1);
      useDutyStore.getState().markAllNotificationsRead();
      const storedNotifs = JSON.parse(localStorage.getItem(`gac_notif_inbox_v1_${notifKey}`)!);
      expect(storedNotifs[0].read).toBe(true);
    } finally {
      stopAuth();
      await useDutyStore.getState().signOutAccount();
    }
  });
});
