import { beforeEach, describe, expect, it } from 'vitest';
import { authService } from '../auth.service';
import { storageService } from '../storage.service';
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

describe('Guard Group Invitations, Identity Assignment, Hide/Delete & Auth Linking', () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: createMemoryStorage(),
      configurable: true,
      writable: true,
    });
  });

  it('mỗi tài khoản đều có mã định danh TK-XXXXXX và liên kết Email/Google/Facebook về 1 tài khoản', async () => {
    const reg = await authService.signUpWithEmail(
      'ngocson@donvi.vn',
      '123456',
      'Đoàn Ngọc Sơn'
    );
    expect(reg.ok).toBe(true);
    expect(reg.profile?.accountCode).toMatch(/^TK-[A-Z0-9]{6}$/);
    const uid = reg.profile!.id;

    const linkG = await authService.linkProvider('google', 'son.personal@gmail.com');
    expect(linkG.ok).toBe(true);
    expect(linkG.profile?.providerEmails?.google).toBe('son.personal@gmail.com');

    const linkFb = await authService.linkProvider('facebook', 'son.fb@facebook.com');
    expect(linkFb.ok).toBe(true);

    await authService.signOut();
    const viaGoogle = await authService.signInWithOAuth('google', 'son.personal@gmail.com');
    expect(viaGoogle.ok).toBe(true);
    expect(viaGoogle.profile?.id).toBe(uid);
    expect(viaGoogle.profile?.accountCode).toBe(reg.profile!.accountCode);

    await authService.signOut();
    const viaFb = await authService.signInWithOAuth('facebook', 'son.fb@facebook.com');
    expect(viaFb.ok).toBe(true);
    expect(viaFb.profile?.id).toBe(uid);

    // Từ chối liên kết trùng Google của người khác
    await authService.signOut();
    await authService.signUpWithEmail('other@donvi.vn', '123456', 'Người Khác');
    const dupLink = await authService.linkProvider('google', 'son.personal@gmail.com');
    expect(dupLink.ok).toBe(false);
  });

  it('mời bằng Gmail hoặc Mã định danh TK-XXXXXX, chọn tên danh sách / Chế độ Khách, Quản trị viên tạo tên mới & gắn', async () => {
    const admin = (
      await authService.signUpWithEmail('admin@k5.vn', '123456', 'Quản Trị K5')
    ).profile!;
    const userB = (
      await authService.signUpWithEmail('linhb@gmail.com', '123456', 'Nguyễn Văn B')
    ).profile!;
    const userC = (
      await authService.signUpWithEmail('linhc@gmail.com', '123456', 'Trần Văn C')
    ).profile!;

    const group = await unitService.createUnit(
      admin.id,
      'Nhóm Gác K5',
      makeSampleState('T.V.Cường'),
      {
        displayName: admin.fullName,
        email: admin.email,
        accountCode: admin.accountCode,
      }
    );
    expect(group.role).toBe('admin');

    // Mời userB bằng Gmail và userC bằng Mã định danh TK-XXXXXX
    const invB = await unitService.inviteMember(
      group.unitId,
      { userId: admin.id, fullName: admin.fullName },
      'linhb@gmail.com'
    );
    const invC = await unitService.inviteMember(
      group.unitId,
      { userId: admin.id, fullName: admin.fullName },
      userC.accountCode
    );
    expect(invB.targetUserId).toBe(userB.id);
    expect(invC.targetUserId).toBe(userC.id);

    // User B nhìn thấy lời mời, đồng ý và chọn Chế độ Khách
    const pendingB = await unitService.listUserPendingInvitations({
      id: userB.id,
      email: userB.email,
      accountCode: userB.accountCode,
    });
    expect(pendingB.length).toBe(1);
    const joinedB = await unitService.respondToInvitation(invB.id, true, userB);
    expect(joinedB?.unitId).toBe(group.unitId);

    await unitService.setMyUnitIdentity(group.unitId, userB.id, null, true);
    let members = await unitService.listUnitMembers(group.unitId);
    expect(members.find((m) => m.userId === userB.id)?.isGuest).toBe(true);

    // User C đồng ý và chọn tên sẵn có trong danh sách
    await unitService.respondToInvitation(invC.id, true, userC);
    await unitService.setMyUnitIdentity(group.unitId, userC.id, 'T.V.Cường', false);
    members = await unitService.listUnitMembers(group.unitId);
    expect(members.find((m) => m.userId === userC.id)?.linkedPersonName).toBe('T.V.Cường');

    // Quản trị viên gắn tên mới cho userB -> userB thoát Chế độ Khách
    await unitService.adminAssignMemberPerson(group.unitId, userB.id, 'N.V.B', false);
    members = await unitService.listUnitMembers(group.unitId);
    const updatedB = members.find((m) => m.userId === userB.id);
    expect(updatedB?.isGuest).toBe(false);
    expect(updatedB?.linkedPersonName).toBe('N.V.B');

    // Thành viên KHÔNG thể tự thoát nhóm, chỉ có thể Ẩn / Hiện lại; Admin có thể Xóa nhóm
    await expect(
      unitService.removeOrLeaveUnit(group.unitId, userB.id, userB.id)
    ).rejects.toThrow();

    expect(await unitService.setUnitHidden(group.unitId, userB.id, true)).toBe(true);
    let bUnits = await unitService.listUserUnits(userB.id);
    expect(bUnits[0].isHidden).toBe(true);

    expect(await unitService.setUnitHidden(group.unitId, userB.id, false)).toBe(true);
    bUnits = await unitService.listUserUnits(userB.id);
    expect(bUnits[0].isHidden).toBe(false);

    // Admin xóa nhóm
    expect(await unitService.deleteUnit(group.unitId, admin.id)).toBe(true);
    expect((await unitService.listUserUnits(admin.id)).length).toBe(0);
    expect((await unitService.listUserUnits(userB.id)).length).toBe(0);
  });

  it('luồng Store: đăng nhập vào Trang chủ chọn nhóm, mở nhóm tự bật chọn danh tính, ẩn/xóa nhóm và cô lập dữ liệu', async () => {
    localStorage.setItem(
      'cham_cong_cat_gac_test_v1',
      JSON.stringify(makeSampleState('Legacy.Keep'))
    );

    const stopAuth = useDutyStore.getState().initAuthAndUnits();

    try {
      // Tạo sẵn tài khoản Admin + Nhóm Gác K5 rồi mời Thành viên 2
      const admin = (
        await authService.signUpWithEmail('adm@hub.vn', '123456', 'Admin Hub')
      ).profile!;
      const group = await unitService.createUnit(
        admin.id,
        'Nhóm Gác A',
        makeSampleState('P.V.Đức'),
        {
          displayName: admin.fullName,
          email: admin.email,
          accountCode: admin.accountCode,
        }
      );

      await useDutyStore.getState().registerWithEmail('mem2@hub.vn', '123456', 'Lê Minh Tuấn');
      await new Promise((r) => setTimeout(r, 20));
      const mem2 = useDutyStore.getState().authUser!;

      // Sau khi đăng nhập phải đang ở Trang chủ chọn nhóm (activeUnitId === null)
      expect(useDutyStore.getState().activeUnitId).toBeNull();

      await unitService.inviteMember(
        group.unitId,
        { userId: admin.id, fullName: admin.fullName },
        mem2.accountCode
      );
      await useDutyStore.getState().refreshGroupHub();
      expect(useDutyStore.getState().pendingInvitations.length).toBe(1);

      const invId = useDutyStore.getState().pendingInvitations[0].id;
      expect(await useDutyStore.getState().acceptInvitation(invId)).toBe(true);

      // Khi thành viên mới tham gia nhóm chưa gắn tên -> tự mở sheet chọn danh tính
      expect(useDutyStore.getState().activeUnitId).toBe(group.unitId);
      expect(useDutyStore.getState().activeModal).toBe('memberIdentity');

      // Chọn chế độ Khách
      await useDutyStore.getState().selectGuestModeInActiveUnit();
      expect(useDutyStore.getState().activeModal).toBeNull();
      expect(useDutyStore.getState().currentUser?.name).toBe('Khách');

      // Ẩn nhóm -> tự thoát ra Trang chủ và giữ isHidden = true
      expect(await useDutyStore.getState().toggleHideUnit(group.unitId, true)).toBe(true);
      expect(useDutyStore.getState().activeUnitId).toBeNull();
      expect(useDutyStore.getState().units[0].isHidden).toBe(true);

      // Hiện lại và vào lại dưới quyền Admin để kiểm tra tạo tên mới & gắn + cô lập backup
      await authService.signInWithEmail('adm@hub.vn', '123456');
      await new Promise((r) => setTimeout(r, 20));
      expect(useDutyStore.getState().activeUnitId).toBeNull();

      await useDutyStore.getState().enterUnit(group.unitId);
      expect(useDutyStore.getState().isAdmin).toBe(true);

      const createdAndAssigned = await useDutyStore
        .getState()
        .adminCreatePersonAndAssign(mem2.id, 'Lê Minh Tuấn', 'L.M.Tuấn');
      expect(createdAndAssigned).toBe(true);
      expect(useDutyStore.getState().personnel.some((p) => p.name === 'L.M.Tuấn')).toBe(
        true
      );
      expect(
        useDutyStore.getState().unitMembers.find((m) => m.userId === mem2.id)
          ?.linkedPersonName
      ).toBe('L.M.Tuấn');

      // Import backup KHÔNG chạm vào dữ liệu legacy
      expect(
        useDutyStore
          .getState()
          .importBackupJSON(JSON.stringify(makeSampleState('GroupOnly')))
      ).toBe(true);
      const legacyAfter = JSON.parse(
        localStorage.getItem('cham_cong_cat_gac_test_v1')!
      ) as AppState;
      expect(legacyAfter.personnel[0].name).toBe('Legacy.Keep');
    } finally {
      stopAuth();
      await useDutyStore.getState().signOutAccount();
    }
  });

  it('sửa tên rút gọn hoặc gộp tên giữ nguyên ca khóa (locked: true), availability, participants và tên gắn thành viên', async () => {
    const stateWithLocked: AppState = {
      personnel: [
        { name: 'N.V.Bắc', fullName: 'Nguyễn Văn Bắc', active: true },
        { name: 'T.V.Tuấn', fullName: 'Trần Văn Tuấn', active: true },
      ],
      sheets: [
        {
          id: 'T12_2026',
          monthNum: 12,
          year: 2026,
          name: 'Tháng 12/2026',
          shortName: 'T12',
          participants: ['N.V.Bắc', 'T.V.Tuấn'],
          availability: { 'N.V.Bắc': ['2026-12-19'] },
          days: [
            {
              date: '2026-12-19',
              shifts: [
                { assigned: 'N.V.Bắc', actual: 'N.V.Bắc' },
                { assigned: 'T.V.Tuấn', actual: 'N.V.Tuấn' },
                { assigned: 'N.V.Bắc', actual: 'T.V.Tuấn' },
                { assigned: '', actual: '', locked: true },
                { assigned: '', actual: '', locked: true },
                { assigned: '', actual: '', locked: true },
              ],
            },
          ],
        },
      ],
      activeSheetId: 'T12_2026',
      adminPass: DEFAULT_ADMIN_PASS,
      dec19LockedPatched: true,
      shortNameMigrated: true,
    };

    const stopAuth = useDutyStore.getState().initAuthAndUnits();
    try {
      await useDutyStore.getState().registerWithEmail('lock@test.vn', '123456', 'Admin Lock');
      await new Promise((r) => setTimeout(r, 20));
      const user = useDutyStore.getState().authUser!;
      const group = await unitService.createUnit(user.id, 'Nhóm Khóa', stateWithLocked, {
        displayName: user.fullName,
        email: user.email,
        accountCode: user.accountCode,
      });
      await useDutyStore.getState().refreshGroupHub();
      await useDutyStore.getState().enterUnit(group.unitId);
      await useDutyStore.getState().adminAssignMemberPerson(user.id, 'N.V.Bắc');

      // 1. Sửa tên rút gọn N.V.Bắc -> Bắc
      expect(
        useDutyStore.getState().updatePersonInfo('N.V.Bắc', 'Nguyễn Văn Bắc', 'Bắc')
      ).toBe(true);

      const s1 = useDutyStore.getState();
      const day1 = s1.sheets[0].days[0];
      expect(day1.shifts[0]).toEqual({ assigned: 'Bắc', actual: 'Bắc' });
      expect(day1.shifts[2]).toEqual({ assigned: 'Bắc', actual: 'T.V.Tuấn' });
      // Ca khóa phải giữ nguyên locked: true!
      expect(day1.shifts[3].locked).toBe(true);
      expect(day1.shifts[4].locked).toBe(true);
      expect(day1.shifts[5].locked).toBe(true);
      expect(s1.sheets[0].participants).toEqual(['Bắc', 'T.V.Tuấn']);
      expect(s1.sheets[0].availability).toEqual({ Bắc: ['2026-12-19'] });
      expect(s1.units[0].linkedPersonName).toBe('Bắc');
      expect(s1.unitMembers[0].linkedPersonName).toBe('Bắc');

      // 2. Gộp tên Bắc -> T.V.Tuấn cũng phải giữ nguyên locked: true
      useDutyStore.getState().mergePersonnel('Bắc', 'T.V.Tuấn');
      const s2 = useDutyStore.getState();
      const day2 = s2.sheets[0].days[0];
      expect(day2.shifts[0]).toEqual({ assigned: 'T.V.Tuấn', actual: 'T.V.Tuấn' });
      expect(day2.shifts[3].locked).toBe(true);
      expect(s2.sheets[0].participants).toEqual(['T.V.Tuấn']);
      expect(s2.units[0].linkedPersonName).toBe('T.V.Tuấn');
    } finally {
      stopAuth();
      await useDutyStore.getState().signOutAccount();
    }
  });

  it('tên rút gọn tùy chỉnh (không có dấu chấm) không bị ghi đè lại thành viết tắt khi tải lại dữ liệu', () => {
    const customState: AppState = {
      personnel: [{ name: 'Bắc', fullName: 'Nguyễn Văn Bắc', active: true }],
      sheets: makeSampleState('Bắc').sheets,
      activeSheetId: 'T12_2026',
      adminPass: DEFAULT_ADMIN_PASS,
      dec19LockedPatched: true,
      shortNameMigrated: true,
    };
    storageService.saveState(customState);
    const reloaded = storageService.loadState();
    expect(reloaded.personnel[0].name).toBe('Bắc');
    expect(reloaded.sheets[0].days[0].shifts[0].assigned).toBe('Bắc');
  });

  it('cho phép tham gia nhóm bằng mã nhóm GAC-XXXX và tự mở bảng chọn danh tính', async () => {
    const stopAuth = useDutyStore.getState().initAuthAndUnits();
    try {
      const admin = (
        await authService.signUpWithEmail('adm.code@test.vn', '123456', 'Admin Code')
      ).profile!;
      const group = await unitService.createUnit(
        admin.id,
        'Nhóm Mã',
        makeSampleState('P.V.An'),
        {
          displayName: admin.fullName,
          email: admin.email,
          accountCode: admin.accountCode,
        }
      );

      await useDutyStore.getState().registerWithEmail('mem.code@test.vn', '123456', 'Thành Viên Mã');
      await new Promise((r) => setTimeout(r, 20));

      const joined = await useDutyStore.getState().joinUnit(group.inviteCode);
      expect(joined).toBe(true);
      expect(useDutyStore.getState().activeUnitId).toBe(group.unitId);
      expect(useDutyStore.getState().activeModal).toBe('memberIdentity');
    } finally {
      stopAuth();
      await useDutyStore.getState().signOutAccount();
    }
  });

  it('tự động cấp mã 5 số duy nhất, giữ nguyên danh sách khi thu hồi, và người đã liên kết tài khoản vẫn vào nhóm bình thường', async () => {
    const stopAuth = useDutyStore.getState().initAuthAndUnits();
    try {
      await useDutyStore.getState().registerWithEmail('chu.nhom@test.vn', '123456', 'Chủ Nhóm');
      await new Promise((r) => setTimeout(r, 20));
      const created = await useDutyStore.getState().createUnit('Đại đội 9', true);
      expect(created).toBe(true);
      await new Promise((r) => setTimeout(r, 30));

      const unitId = useDutyStore.getState().activeUnitId!;
      const people = useDutyStore.getState().personnel;
      expect(people.length).toBeGreaterThanOrEqual(2);

      // 1. Tạo nhóm đã tự cấp mã 5 số duy nhất cho tất cả quân nhân
      const autoCodes = useDutyStore.getState().unitAccessCodes;
      expect(autoCodes.length).toBe(people.length);
      const codeSet = new Set(autoCodes.map((c) => c.code));
      expect(codeSet.size).toBe(people.length);
      autoCodes.forEach((c) => expect(c.code).toMatch(/^\d{5}$/));

      // Thêm người mới cũng tự động cấp mã 5 số duy nhất
      const added = useDutyStore.getState().addNewPerson('N.T.Mới', 'Nguyễn Thế Mới');
      expect(added).toBe(true);
      await new Promise((r) => setTimeout(r, 30));
      const newPersonCode = useDutyStore
        .getState()
        .unitAccessCodes.find((c) => c.personName === 'N.T.Mới');
      expect(newPersonCode).toBeDefined();
      expect(newPersonCode!.code).toMatch(/^\d{5}$/);
      expect(codeSet.has(newPersonCode!.code)).toBe(false);

      const targetName = people[0].name;
      const targetCode = useDutyStore
        .getState()
        .unitAccessCodes.find((c) => c.personName === targetName)!;

      // 2. Đăng nhập nhanh bằng mã 5 số nhiều lần -> định danh đúng người & có gắn cờ isAnonymous
      await useDutyStore.getState().signOutAccount();
      const login1 = await useDutyStore.getState().loginWithAccessCode(targetCode.code);
      expect(login1).toBe(true);
      expect(useDutyStore.getState().activeUnitId).toBe(unitId);
      expect(useDutyStore.getState().isAdmin).toBe(false);
      expect(useDutyStore.getState().currentUser?.name).toBe(targetName);
      expect(useDutyStore.getState().currentUser?.fullName).toBe(
        people[0].fullName || people[0].name
      );
      expect(useDutyStore.getState().authUser?.isAnonymous).toBe(true);

      await useDutyStore.getState().signOutAccount();
      const login2 = await useDutyStore.getState().loginWithAccessCode(targetCode.code);
      expect(login2).toBe(true);
      expect(useDutyStore.getState().currentUser?.name).toBe(targetName);

      // 3. Người này liên kết Email chính thức (nâng cấp tài khoản)
      const upgraded = await useDutyStore
        .getState()
        .setOrUpdateEmailPassword('thanhvien.chinh@test.vn', 'MatKhau123');
      expect(upgraded).toBe(true);
      expect(useDutyStore.getState().authUser?.isAnonymous).toBe(false);

      // 4. Người khác dùng mã của secondPerson nhưng KHÔNG liên kết tài khoản
      const secondPerson = people[1].name;
      const secondCode = autoCodes.find((c) => c.personName === secondPerson)!;

      // Và một tài khoản đã đăng ký sẵn nhập thẳng mã 5 số của N.T.Mới trong GroupHub -> giữ quyền vĩnh viễn
      await useDutyStore.getState().signOutAccount();
      await useDutyStore.getState().registerWithEmail('co.san@test.vn', '123456', 'Có Sẵn');
      await new Promise((r) => setTimeout(r, 20));
      const directJoined = await useDutyStore.getState().joinUnit(newPersonCode!.code);
      expect(directJoined).toBe(true);
      expect(useDutyStore.getState().currentUser?.name).toBe('N.T.Mới');
      expect(useDutyStore.getState().currentUser?.fullName).toBe('Nguyễn Thế Mới');

      // 5. Chủ nhóm thu hồi mã của targetName & N.T.Mới & secondPerson
      await useDutyStore.getState().signOutAccount();
      await useDutyStore.getState().loginWithEmail('chu.nhom@test.vn', '123456');
      await new Promise((r) => setTimeout(r, 20));
      await useDutyStore.getState().enterUnit(unitId);

      // Cả 2 người đã liên kết đều hiện isVerifiedAccount = true
      await useDutyStore.getState().loadActiveUnitMembers();
      const membersBeforeRevoke = useDutyStore.getState().unitMembers;
      expect(
        membersBeforeRevoke.some(
          (m) => m.linkedPersonName === targetName && m.isVerifiedAccount
        )
      ).toBe(true);
      expect(
        membersBeforeRevoke.some(
          (m) => m.linkedPersonName === 'N.T.Mới' && m.isVerifiedAccount
        )
      ).toBe(true);

      // Thu hồi mã 5 số -> danh sách quân số vẫn giữ nguyên tên họ, bản tạm chưa liên kết bị xóa, bản đã liên kết giữ nguyên
      expect(await useDutyStore.getState().revokePersonAccessCode(targetName)).toBe(true);
      expect(await useDutyStore.getState().revokePersonAccessCode('N.T.Mới')).toBe(true);
      expect(await useDutyStore.getState().revokePersonAccessCode(secondPerson)).toBe(true);
      expect(useDutyStore.getState().personnel.some((p) => p.name === targetName)).toBe(true);
      expect(useDutyStore.getState().personnel.some((p) => p.name === 'N.T.Mới')).toBe(true);
      expect(useDutyStore.getState().personnel.some((p) => p.name === secondPerson)).toBe(true);

      await useDutyStore.getState().loadActiveUnitMembers();
      const membersAfterRevoke = useDutyStore.getState().unitMembers;
      expect(
        membersAfterRevoke.filter((m) => m.linkedPersonName === targetName).length
      ).toBe(1);
      expect(
        membersAfterRevoke.find((m) => m.linkedPersonName === targetName)?.isVerifiedAccount
      ).toBe(true);

      // 6. Mã đã thu hồi không thể dùng để đăng nhập nhanh nữa
      await useDutyStore.getState().signOutAccount();
      expect(await useDutyStore.getState().loginWithAccessCode(targetCode.code)).toBe(false);
      expect(await useDutyStore.getState().loginWithAccessCode(secondCode.code)).toBe(false);
      expect(useDutyStore.getState().authUser).toBeNull();

      // 7. Nhưng tài khoản đã liên kết Email vẫn đăng nhập & vào nhóm bình thường
      const memberEmailOk = await useDutyStore
        .getState()
        .loginWithEmail('thanhvien.chinh@test.vn', 'MatKhau123');
      expect(memberEmailOk).toBe(true);
      await new Promise((r) => setTimeout(r, 20));
      expect(useDutyStore.getState().units.some((u) => u.unitId === unitId)).toBe(true);
      await useDutyStore.getState().enterUnit(unitId);
      expect(useDutyStore.getState().activeUnitId).toBe(unitId);
      expect(useDutyStore.getState().currentUser?.name).toBe(targetName);

      // Người có sẵn tài khoản đã nhập mã N.T.Mới cũng vẫn còn trong nhóm
      await useDutyStore.getState().signOutAccount();
      await useDutyStore.getState().loginWithEmail('co.san@test.vn', '123456');
      await new Promise((r) => setTimeout(r, 20));
      expect(useDutyStore.getState().units.some((u) => u.unitId === unitId)).toBe(true);
      await useDutyStore.getState().enterUnit(unitId);
      expect(useDutyStore.getState().currentUser?.name).toBe('N.T.Mới');

      // 8. Chủ nhóm không thể phong thêm Admin thứ 2, và mã '0' không thể đăng nhập bằng mã
      const coSanUserId = useDutyStore.getState().authUser!.id;
      await useDutyStore.getState().signOutAccount();
      expect(await useDutyStore.getState().loginWithAccessCode('0')).toBe(false);
      await useDutyStore.getState().loginWithEmail('chu.nhom@test.vn', '123456');
      await new Promise((r) => setTimeout(r, 20));
      await useDutyStore.getState().enterUnit(unitId);
      expect(await useDutyStore.getState().updateUnitMemberRole(coSanUserId, 'admin')).toBe(false);
    } finally {
      stopAuth();
      await useDutyStore.getState().signOutAccount();
    }
  });
});
