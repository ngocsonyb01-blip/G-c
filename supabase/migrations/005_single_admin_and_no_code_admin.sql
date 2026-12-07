-- Enforce strictly 1 Admin (group owner) per guard group and block Admin code login ('0').

-- 1. Trigger: guarantee each unit can have at most 1 Admin (the owner)
create or replace function public.prevent_member_role_escalation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_owner_id uuid;
begin
  select owner_id into v_owner_id from public.units where id = new.unit_id;

  if tg_op = 'INSERT' then
    if new.role = 'admin' and new.user_id is distinct from v_owner_id then
      raise exception 'Mỗi nhóm gác chỉ có duy nhất 1 Quản trị viên (Người lập nhóm)';
    end if;
    return new;
  end if;

  if new.role is distinct from old.role then
    raise exception 'Mỗi nhóm gác chỉ có duy nhất 1 Quản trị viên (không thể thay đổi vai trò)';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_prevent_member_role_escalation on public.unit_members;
create trigger trg_prevent_member_role_escalation
  before insert or update on public.unit_members
  for each row
  execute function public.prevent_member_role_escalation();

-- 2. Disable role promotion/demotion via RPC
create or replace function public.update_unit_member_role(
  p_unit_id uuid,
  p_target_user_id uuid,
  p_role text
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  raise exception 'Mỗi nhóm gác chỉ có duy nhất 1 Quản trị viên (Người lập nhóm)';
end;
$$;

-- 3. Reject code '0' in redeem_unit_access_code (Admin must log in with Google/Email)
create or replace function public.redeem_unit_access_code(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_digits text;
  v_norm text;
  v_code_row public.unit_access_codes;
  v_unit public.units;
  v_member public.unit_members;
  v_auth_email text;
  v_is_anon boolean := true;
  v_full_name text;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  v_digits := regexp_replace(trim(coalesce(p_code, '')), '\s+', '', 'g');
  v_norm := regexp_replace(upper(trim(coalesce(p_code, ''))), '[^A-Z0-9]', '', 'g');

  if v_digits = '' then
    raise exception 'Vui lòng nhập mã đăng nhập';
  end if;

  if v_digits = '0' then
    raise exception 'Quản trị viên bắt buộc đăng nhập bằng tài khoản Google hoặc Email.';
  end if;

  select * into v_code_row
  from public.unit_access_codes
  where code = v_digits
     or regexp_replace(upper(code), '[^A-Z0-9]', '', 'g') = v_norm
  limit 1;

  if not found then
    raise exception 'Mã đăng nhập không đúng hoặc đã bị thu hồi.';
  end if;

  select * into v_unit
  from public.units
  where id = v_code_row.unit_id;

  if not found then
    raise exception 'Nhóm gác không còn tồn tại.';
  end if;

  select email, coalesce(is_anonymous, false)
  into v_auth_email, v_is_anon
  from auth.users
  where id = v_uid;

  select nullif(trim(p.value->>'fullName'), '')
  into v_full_name
  from public.unit_states us,
       lateral jsonb_array_elements(coalesce(us.state_json->'personnel', '[]'::jsonb)) as p(value)
  where us.unit_id = v_unit.id
    and trim(p.value->>'name') = v_code_row.person_name
  limit 1;

  v_full_name := coalesce(v_full_name, v_code_row.person_name);

  select * into v_member
  from public.unit_members
  where unit_id = v_unit.id and user_id = v_uid;

  if not found then
    insert into public.unit_members (
      unit_id, user_id, role, linked_person_name, display_name, email, is_guest, is_hidden, access_code
    )
    values (
      v_unit.id,
      v_uid,
      'member',
      v_code_row.person_name,
      v_full_name,
      coalesce(v_auth_email, ''),
      false,
      false,
      case when v_is_anon then v_code_row.code else null end
    )
    returning * into v_member;
  else
    update public.unit_members
    set linked_person_name = v_code_row.person_name,
        display_name = case
          when role = 'admin' then coalesce(nullif(trim(display_name), ''), v_full_name)
          else v_full_name
        end,
        email = coalesce(nullif(trim(v_auth_email), ''), email, ''),
        is_guest = false,
        is_hidden = false,
        access_code = case
          when role = 'admin' or not v_is_anon then null
          else v_code_row.code
        end
    where id = v_member.id
    returning * into v_member;
  end if;

  return jsonb_build_object(
    'unitId', v_unit.id,
    'unitName', v_unit.name,
    'inviteCode', v_unit.invite_code,
    'role', v_member.role,
    'linkedPersonName', v_member.linked_person_name,
    'isOwner', (v_unit.owner_id = v_uid),
    'isGuest', coalesce(v_member.is_guest, false),
    'isHidden', coalesce(v_member.is_hidden, false)
  );
end;
$$;

-- 4. Clean up any secondary admins (demote non-owners) & remove code '0' from viewer access codes
do $$
begin
  -- Temporarily bypass trigger check is unnecessary if we disable/enable or update directly?
  -- Note: trigger blocks role change, so drop trigger briefly during cleanup then recreate it.
  drop trigger if exists trg_prevent_member_role_escalation on public.unit_members;

  update public.unit_members um
  set role = 'member'
  from public.units u
  where um.unit_id = u.id
    and um.role = 'admin'
    and um.user_id is distinct from u.owner_id;

  create trigger trg_prevent_member_role_escalation
    before insert or update on public.unit_members
    for each row
    execute function public.prevent_member_role_escalation();

  delete from public.unit_access_codes
  where code = '0';
end $$;
