-- Keep short numeric codes (0, 1..15) for the synced legacy unit ('Lịch Gác Chính', legacy_sync_id = 'main')
-- while strictly generating unique 5-digit numeric codes (10000-99999) for all other/new groups.

create or replace function public.generate_unit_access_code(p_unit_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_legacy_id text;
  v_num int := 1;
  v_candidate text;
begin
  select legacy_sync_id into v_legacy_id
  from public.units
  where id = p_unit_id;

  if v_legacy_id = 'main' then
    loop
      v_candidate := v_num::text;
      exit when not exists (
        select 1 from public.unit_access_codes where code = v_candidate
      );
      v_num := v_num + 1;
      if v_num > 9999 then
        return public.generate_numeric_access_code();
      end if;
    end loop;
    return v_candidate;
  end if;

  return public.generate_numeric_access_code();
end;
$$;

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
      v_code := public.generate_unit_access_code(p_unit_id);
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
      v_code := public.generate_unit_access_code(p_unit_id);
      begin
        insert into public.unit_access_codes (unit_id, person_name, code, created_by_user_id)
        values (p_unit_id, v_person, v_code, v_uid)
        returning * into v_row;
        exit;
      exception
        when unique_violation then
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

-- Re-issue classic 0, 1..15 codes for Lịch Gác Chính (legacy_sync_id = 'main')
do $$
declare
  v_main_unit_id uuid;
  v_owner_id uuid;
  v_state jsonb;
  v_person jsonb;
  v_short text;
  v_full text;
  v_next_num int := 1;
  v_code text;
begin
  select id, owner_id into v_main_unit_id, v_owner_id
  from public.units
  where legacy_sync_id = 'main'
  limit 1;

  if v_main_unit_id is null then
    return;
  end if;

  -- Protect linked permanent accounts; expire temporary unlinked sessions tied to old 5-digit codes
  update public.unit_members um
  set access_code = null
  where um.unit_id = v_main_unit_id
    and um.access_code is not null
    and exists (
      select 1 from auth.users au
      where au.id = um.user_id and coalesce(au.is_anonymous, false) = false
    );

  delete from public.unit_members um
  where um.unit_id = v_main_unit_id
    and um.access_code is not null
    and exists (
      select 1 from auth.users au
      where au.id = um.user_id and coalesce(au.is_anonymous, false) = true
    );

  delete from public.unit_access_codes
  where unit_id = v_main_unit_id;

  select state_json into v_state
  from public.unit_states
  where unit_id = v_main_unit_id;

  for v_person in
    select value
    from jsonb_array_elements(coalesce(v_state->'personnel', '[]'::jsonb))
  loop
    v_short := trim(coalesce(v_person->>'name', ''));
    v_full := lower(trim(coalesce(nullif(v_person->>'fullName', ''), v_short)));

    if v_short <> '' then
      if v_full = 'đoàn ngọc sơn' then
        v_code := '0';
      else
        while exists (select 1 from public.unit_access_codes where code = v_next_num::text) loop
          v_next_num := v_next_num + 1;
        end loop;
        v_code := v_next_num::text;
        v_next_num := v_next_num + 1;
      end if;

      insert into public.unit_access_codes (unit_id, person_name, code, created_by_user_id)
      values (v_main_unit_id, v_short, v_code, v_owner_id);
    end if;
  end loop;
end $$;

-- Return all updated short codes of Lịch Gác Chính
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
order by case when uac.code ~ '^\d+$' then uac.code::int else 999999 end asc;
