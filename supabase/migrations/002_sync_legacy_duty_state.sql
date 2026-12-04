-- Sync legacy cloud guard schedule (public.duty_state id = 'main') into owner's multi-unit group,
-- enable loop-safe bidirectional sync between duty_state and unit_states,
-- and issue reusable view-only MC-XXXXXX login codes for every person in the roster.

create extension if not exists pgcrypto;

-- 1. Link multi-unit group optionally to a legacy duty_state row (e.g. 'main')
alter table public.units add column if not exists legacy_sync_id text;

create unique index if not exists idx_units_legacy_sync_id
  on public.units (legacy_sync_id)
  where legacy_sync_id is not null;

-- 2. Bidirectional loop-safe triggers between public.unit_states and public.duty_state
create or replace function public.sync_unit_state_to_legacy_duty_state()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_legacy_id text;
begin
  if pg_trigger_depth() > 1 then
    return new;
  end if;

  if tg_op = 'UPDATE' and new.state_json is not distinct from old.state_json then
    return new;
  end if;

  select legacy_sync_id into v_legacy_id
  from public.units
  where id = new.unit_id;

  if v_legacy_id is not null then
    insert into public.duty_state (id, state_json, updated_at)
    values (v_legacy_id, new.state_json, coalesce(new.updated_at, now()))
    on conflict (id) do update
      set state_json = excluded.state_json,
          updated_at = excluded.updated_at;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_sync_unit_state_to_legacy on public.unit_states;
create trigger trg_sync_unit_state_to_legacy
  after insert or update of state_json on public.unit_states
  for each row
  execute function public.sync_unit_state_to_legacy_duty_state();

create or replace function public.sync_legacy_duty_state_to_unit_state()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_unit_id uuid;
begin
  if pg_trigger_depth() > 1 then
    return new;
  end if;

  if tg_op = 'UPDATE' and new.state_json is not distinct from old.state_json then
    return new;
  end if;

  select id into v_unit_id
  from public.units
  where legacy_sync_id = new.id
  limit 1;

  if v_unit_id is not null then
    insert into public.unit_states (unit_id, state_json, updated_at)
    values (v_unit_id, new.state_json, coalesce(new.updated_at, now()))
    on conflict (unit_id) do update
      set state_json = excluded.state_json,
          updated_at = excluded.updated_at;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_sync_legacy_to_unit_state on public.duty_state;
create trigger trg_sync_legacy_to_unit_state
  after insert or update of state_json on public.duty_state
  for each row
  execute function public.sync_legacy_duty_state_to_unit_state();

-- 3. Helper to generate unique MC-XXXXXX access codes matching client format
create or replace function public.generate_mc_access_code()
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_chars constant text := '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  v_suffix text;
  v_candidate text;
  i int;
begin
  loop
    v_suffix := '';
    for i in 1..6 loop
      v_suffix := v_suffix || substr(v_chars, (floor(random() * length(v_chars))::int + 1), 1);
    end loop;
    v_candidate := 'MC-' || v_suffix;

    exit when not exists (
      select 1 from public.unit_access_codes where code = v_candidate
    );
  end loop;

  return v_candidate;
end;
$$;

-- 4. One-time / idempotent import from legacy duty_state ('main') & bulk access-code issuance
do $$
declare
  v_chars constant text := '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  v_owner_id uuid;
  v_legacy_state jsonb;
  v_synced_state jsonb;
  v_unit_id uuid;
  v_invite_code text;
  v_person jsonb;
  v_person_name text;
  i int;
begin
  select id into v_owner_id
  from auth.users
  where lower(email) = 'ngocsonyb01@gmail.com'
  order by created_at asc
  limit 1;

  if v_owner_id is null then
    raise exception 'Không tìm thấy tài khoản ngocsonyb01@gmail.com trong auth.users';
  end if;

  select state_json into v_legacy_state
  from public.duty_state
  where id = 'main'
  limit 1;

  if v_legacy_state is null then
    raise exception 'Không tìm thấy dữ liệu lịch gác cũ (duty_state.id = main)';
  end if;

  v_synced_state := v_legacy_state || jsonb_build_object('shortNameMigrated', true);

  -- Prefer already-linked unit, otherwise pick earliest unit owned by ngocsonyb01@gmail.com
  select id into v_unit_id
  from public.units
  where legacy_sync_id = 'main'
  limit 1;

  if v_unit_id is null then
    select id into v_unit_id
    from public.units
    where owner_id = v_owner_id
    order by created_at asc
    limit 1;
  end if;

  if v_unit_id is null then
    loop
      v_invite_code := 'GAC-';
      for i in 1..4 loop
        v_invite_code := v_invite_code || substr(v_chars, (floor(random() * length(v_chars))::int + 1), 1);
      end loop;
      exit when not exists (
        select 1 from public.units where invite_code = v_invite_code
      );
    end loop;

    insert into public.units (name, invite_code, owner_id, legacy_sync_id)
    values ('Lịch Gác Chính', v_invite_code, v_owner_id, 'main')
    returning id into v_unit_id;

    insert into public.unit_members (
      unit_id, user_id, role, linked_person_name, display_name, email, is_guest, is_hidden
    )
    values (
      v_unit_id,
      v_owner_id,
      'admin',
      'Đ.N.Sơn',
      'Đoàn Ngọc Sơn',
      'ngocsonyb01@gmail.com',
      false,
      false
    )
    on conflict (unit_id, user_id) do update
      set role = 'admin',
          linked_person_name = coalesce(nullif(trim(public.unit_members.linked_person_name), ''), 'Đ.N.Sơn'),
          is_guest = false,
          is_hidden = false;
  else
    update public.units
    set legacy_sync_id = 'main'
    where id = v_unit_id;

    insert into public.unit_members (
      unit_id, user_id, role, linked_person_name, display_name, email, is_guest, is_hidden
    )
    values (
      v_unit_id,
      v_owner_id,
      'admin',
      'Đ.N.Sơn',
      'Đoàn Ngọc Sơn',
      'ngocsonyb01@gmail.com',
      false,
      false
    )
    on conflict (unit_id, user_id) do update
      set role = 'admin',
          linked_person_name = coalesce(nullif(trim(public.unit_members.linked_person_name), ''), 'Đ.N.Sơn'),
          is_guest = false,
          is_hidden = false;
  end if;

  insert into public.unit_states (unit_id, state_json, updated_at)
  values (v_unit_id, v_synced_state, now())
  on conflict (unit_id) do update
    set state_json = excluded.state_json,
        updated_at = now();

  for v_person in
    select value
    from jsonb_array_elements(coalesce(v_synced_state->'personnel', '[]'::jsonb))
  loop
    v_person_name := trim(coalesce(v_person->>'name', ''));
    if v_person_name <> '' then
      insert into public.unit_access_codes (unit_id, person_name, code, created_by_user_id)
      values (v_unit_id, v_person_name, public.generate_mc_access_code(), v_owner_id)
      on conflict (unit_id, person_name) do nothing;
    end if;
  end loop;
end $$;

-- 5. Return complete synced roster + MC-XXXXXX access codes for verification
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
