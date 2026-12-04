-- Upgrade unit access codes to globally unique auto-issued 5-digit numeric codes (10000-99999)
-- and protect verified linked Google/Email accounts when an admin rotates or revokes a code.

-- 1. Unique 5-digit numeric generator (10000 - 99999)
create or replace function public.generate_numeric_access_code()
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_candidate text;
  v_attempts int := 0;
begin
  loop
    v_attempts := v_attempts + 1;
    if v_attempts > 200 then
      raise exception 'Không thể tạo mã 5 số duy nhất, vui lòng thử lại';
    end if;

    v_candidate := (10000 + floor(random() * 90000)::int)::text;

    exit when not exists (
      select 1 from public.unit_access_codes where code = v_candidate
    );
  end loop;

  return v_candidate;
end;
$$;

-- Keep legacy helper returning the new 5-digit numeric format as well
create or replace function public.generate_mc_access_code()
returns text
language plpgsql
security definer
set search_path = public
as $$
begin
  return public.generate_numeric_access_code();
end;
$$;

-- 2. Server-side unique issuance & rotation (protects verified accounts)
create or replace function public.issue_unit_access_code(
  p_unit_id uuid,
  p_person_name text,
  p_code text default null,
  p_rotate boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_person text := trim(coalesce(p_person_name, ''));
  v_code text;
  v_old_code text;
  v_row public.unit_access_codes;
  v_retries int := 0;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  if not public.is_unit_admin(p_unit_id) then
    raise exception 'Chỉ Quản trị viên nhóm mới có quyền cấp mã đăng nhập';
  end if;

  if v_person = '' then
    raise exception 'Thiếu tên quân nhân';
  end if;

  select * into v_row
  from public.unit_access_codes
  where unit_id = p_unit_id and person_name = v_person;

  if found and not coalesce(p_rotate, false) then
    return jsonb_build_object(
      'id', v_row.id,
      'unitId', v_row.unit_id,
      'personName', v_row.person_name,
      'code', v_row.code,
      'createdByUserId', v_row.created_by_user_id,
      'createdAt', v_row.created_at,
      'updatedAt', v_row.updated_at
    );
  end if;

  if found and coalesce(p_rotate, false) then
    v_old_code := v_row.code;

    -- Keep verified linked accounts in group; only expire pure anonymous code sessions
    update public.unit_members um
    set access_code = null
    where um.unit_id = p_unit_id
      and um.access_code = v_old_code
      and exists (
        select 1 from auth.users au
        where au.id = um.user_id and coalesce(au.is_anonymous, false) = false
      );

    delete from public.unit_members um
    where um.unit_id = p_unit_id
      and um.access_code = v_old_code
      and exists (
        select 1 from auth.users au
        where au.id = um.user_id and coalesce(au.is_anonymous, false) = true
      );

    loop
      v_retries := v_retries + 1;
      v_code := public.generate_numeric_access_code();
      begin
        update public.unit_access_codes
        set code = v_code,
            created_by_user_id = v_uid,
            updated_at = now()
        where id = v_row.id
        returning * into v_row;
        exit;
      exception
        when unique_violation then
          if v_retries >= 20 then
            raise;
          end if;
      end;
    end loop;
  else
    loop
      v_retries := v_retries + 1;
      v_code := public.generate_numeric_access_code();
      begin
        insert into public.unit_access_codes (unit_id, person_name, code, created_by_user_id)
        values (p_unit_id, v_person, v_code, v_uid)
        returning * into v_row;
        exit;
      exception
        when unique_violation then
          -- In case of same (unit_id, person_name) race, return existing row cleanly
          select * into v_row
          from public.unit_access_codes
          where unit_id = p_unit_id and person_name = v_person;
          if found then
            exit;
          end if;
          if v_retries >= 20 then
            raise;
          end if;
      end;
    end loop;
  end if;

  return jsonb_build_object(
    'id', v_row.id,
    'unitId', v_row.unit_id,
    'personName', v_row.person_name,
    'code', v_row.code,
    'createdByUserId', v_row.created_by_user_id,
    'createdAt', v_row.created_at,
    'updatedAt', v_row.updated_at
  );
end;
$$;

-- 3. Revoke access code without touching roster or linked permanent accounts
create or replace function public.revoke_unit_access_code(
  p_unit_id uuid,
  p_person_name text
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_person text := trim(coalesce(p_person_name, ''));
  v_code text;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  if not public.is_unit_admin(p_unit_id) then
    raise exception 'Chỉ Quản trị viên nhóm mới có quyền thu hồi mã đăng nhập';
  end if;

  delete from public.unit_access_codes
  where unit_id = p_unit_id and person_name = v_person
  returning code into v_code;

  if v_code is not null then
    -- Linked permanent accounts stay in the group permanently
    update public.unit_members um
    set access_code = null
    where um.unit_id = p_unit_id
      and um.access_code = v_code
      and exists (
        select 1 from auth.users au
        where au.id = um.user_id and coalesce(au.is_anonymous, false) = false
      );

    -- Remove only unlinked anonymous sessions tied to this revoked code
    delete from public.unit_members um
    where um.unit_id = p_unit_id
      and um.access_code = v_code
      and exists (
        select 1 from auth.users au
        where au.id = um.user_id and coalesce(au.is_anonymous, false) = true
      );

    return true;
  end if;

  return false;
end;
$$;

-- 4. Redeem 5-digit access code: preserve exact person identity and mark verified users immune to code revocation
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

-- 5. Sync memberships after anonymous user links Google / Email so code revocation won't affect them
create or replace function public.sync_verified_account_memberships()
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_auth_email text;
  v_is_anon boolean := true;
begin
  if v_uid is null then
    return false;
  end if;

  select email, coalesce(is_anonymous, false)
  into v_auth_email, v_is_anon
  from auth.users
  where id = v_uid;

  if coalesce(v_is_anon, true) then
    return false;
  end if;

  update public.unit_members
  set access_code = null,
      email = coalesce(nullif(trim(v_auth_email), ''), email, '')
  where user_id = v_uid;

  return true;
end;
$$;

-- 6. Convert all existing non-5-digit access codes to unique 5-digit numeric codes
do $$
declare
  r record;
  v_new_code text;
begin
  -- Promote any already-verified member rows before updating codes
  update public.unit_members um
  set access_code = null
  where um.access_code is not null
    and exists (
      select 1 from auth.users au
      where au.id = um.user_id and coalesce(au.is_anonymous, false) = false
    );

  for r in
    select id, unit_id, code
    from public.unit_access_codes
    where code !~ '^\d{5}$'
    order by created_at asc
  loop
    v_new_code := public.generate_numeric_access_code();

    update public.unit_access_codes
    set code = v_new_code,
        updated_at = now()
    where id = r.id;

    update public.unit_members
    set access_code = v_new_code
    where unit_id = r.unit_id
      and access_code = r.code;
  end loop;
end $$;

-- 7. Return updated 5-digit access codes for the synced legacy group
select
  u.name as unit_name,
  u.invite_code,
  uac.person_name,
  coalesce(nullif(trim(p.value->>'fullName'), ''), uac.person_name) as full_name,
  coalesce((p.value->>'active')::boolean, true) as is_active,
  uac.code as access_code
from public.unit_access_codes uac
join public.units u on u.id = uac.unit_id
join public.unit_states us on us.unit_id = u.id
left join lateral jsonb_array_elements(coalesce(us.state_json->'personnel', '[]'::jsonb)) as p(value)
  on trim(p.value->>'name') = uac.person_name
where u.legacy_sync_id = 'main'
order by coalesce((p.value->>'active')::boolean, true) desc, uac.person_name asc;
