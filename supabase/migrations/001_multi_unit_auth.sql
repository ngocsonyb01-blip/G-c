-- Multi-Unit & Multi-User Authentication Schema for Gac 2026
-- Run this migration in Supabase SQL Editor when deploying to production.

create extension if not exists pgcrypto;

create table if not exists public.units (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  invite_code text not null unique,
  owner_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.unit_members (
  id uuid primary key default gen_random_uuid(),
  unit_id uuid not null references public.units(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('admin', 'member')) default 'member',
  linked_person_name text,
  display_name text,
  email text,
  joined_at timestamptz not null default now(),
  unique (unit_id, user_id)
);

alter table public.unit_members add column if not exists display_name text;
alter table public.unit_members add column if not exists email text;

create table if not exists public.unit_states (
  unit_id uuid primary key references public.units(id) on delete cascade,
  state_json jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.units enable row level security;
alter table public.unit_members enable row level security;
alter table public.unit_states enable row level security;

-- Helper functions (security definer avoids RLS recursion on unit_members)
create or replace function public.is_unit_member(p_unit_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.unit_members
    where unit_id = p_unit_id and user_id = auth.uid()
  );
$$;

create or replace function public.is_unit_admin(p_unit_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.unit_members
    where unit_id = p_unit_id and user_id = auth.uid() and role = 'admin'
  );
$$;

-- Prevent non-admin members from escalating their own role via direct UPDATE, and protect unit owner role
create or replace function public.prevent_member_role_escalation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_owner_id uuid;
begin
  if new.role is distinct from old.role then
    -- Allow privileged DB sessions / RPCs when auth.uid() is null, otherwise require unit admin
    if auth.uid() is not null and not public.is_unit_admin(old.unit_id) then
      raise exception 'Chỉ Admin đơn vị mới có quyền thay đổi vai trò thành viên';
    end if;

    select owner_id into v_owner_id from public.units where id = old.unit_id;
    if old.user_id = v_owner_id and new.role <> 'admin' then
      raise exception 'Không thể hạ quyền của Chủ đơn vị';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_prevent_member_role_escalation on public.unit_members;
create trigger trg_prevent_member_role_escalation
  before update on public.unit_members
  for each row
  execute function public.prevent_member_role_escalation();

-- RLS Policies
drop policy if exists "units_select_member" on public.units;
create policy "units_select_member"
  on public.units for select
  using (public.is_unit_member(id) or owner_id = auth.uid());

drop policy if exists "units_update_admin" on public.units;
create policy "units_update_admin"
  on public.units for update
  using (public.is_unit_admin(id));

drop policy if exists "unit_members_select_member" on public.unit_members;
create policy "unit_members_select_member"
  on public.unit_members for select
  using (public.is_unit_member(unit_id) or user_id = auth.uid());

drop policy if exists "unit_members_update_self_or_admin" on public.unit_members;
create policy "unit_members_update_self_or_admin"
  on public.unit_members for update
  using (user_id = auth.uid() or public.is_unit_admin(unit_id));

drop policy if exists "unit_members_delete_admin" on public.unit_members;
create policy "unit_members_delete_admin"
  on public.unit_members for delete
  using (public.is_unit_admin(unit_id) or user_id = auth.uid());

drop policy if exists "unit_states_select_member" on public.unit_states;
create policy "unit_states_select_member"
  on public.unit_states for select
  using (public.is_unit_member(unit_id));

drop policy if exists "unit_states_insert_admin" on public.unit_states;
create policy "unit_states_insert_admin"
  on public.unit_states for insert
  with check (public.is_unit_admin(unit_id));

drop policy if exists "unit_states_update_admin" on public.unit_states;
create policy "unit_states_update_admin"
  on public.unit_states for update
  using (public.is_unit_admin(unit_id));

-- Atomic RPC: create a new unit, assign caller as admin, and store initial state
create or replace function public.create_unit_with_state(
  p_name text,
  p_invite_code text,
  p_initial_state jsonb,
  p_display_name text default null,
  p_email text default null,
  p_linked_person_name text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_unit public.units;
  v_auth_email text;
  v_auth_name text;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  select email, coalesce(raw_user_meta_data->>'full_name', raw_user_meta_data->>'name', split_part(email, '@', 1))
  into v_auth_email, v_auth_name
  from auth.users
  where id = v_uid;

  insert into public.units (name, invite_code, owner_id)
  values (trim(p_name), upper(trim(p_invite_code)), v_uid)
  returning * into v_unit;

  insert into public.unit_members (unit_id, user_id, role, linked_person_name, display_name, email)
  values (
    v_unit.id,
    v_uid,
    'admin',
    nullif(trim(coalesce(p_linked_person_name, '')), ''),
    coalesce(nullif(trim(coalesce(p_display_name, '')), ''), v_auth_name, 'Admin'),
    coalesce(nullif(trim(coalesce(p_email, '')), ''), v_auth_email, '')
  );

  insert into public.unit_states (unit_id, state_json)
  values (v_unit.id, p_initial_state);

  return jsonb_build_object(
    'unitId', v_unit.id,
    'unitName', v_unit.name,
    'inviteCode', v_unit.invite_code,
    'role', 'admin',
    'linkedPersonName', nullif(trim(coalesce(p_linked_person_name, '')), ''),
    'isOwner', true
  );
end;
$$;

-- Atomic RPC: join an existing unit by invite code
create or replace function public.join_unit_by_code(
  p_invite_code text,
  p_linked_person_name text default null,
  p_display_name text default null,
  p_email text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_unit public.units;
  v_member public.unit_members;
  v_auth_email text;
  v_auth_name text;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  select email, coalesce(raw_user_meta_data->>'full_name', raw_user_meta_data->>'name', split_part(email, '@', 1))
  into v_auth_email, v_auth_name
  from auth.users
  where id = v_uid;

  select * into v_unit
  from public.units
  where upper(invite_code) = upper(trim(p_invite_code))
  limit 1;

  if v_unit.id is null then
    raise exception 'Mã mời đơn vị không tồn tại';
  end if;

  insert into public.unit_members (unit_id, user_id, role, linked_person_name, display_name, email)
  values (
    v_unit.id,
    v_uid,
    'member',
    nullif(trim(coalesce(p_linked_person_name, '')), ''),
    coalesce(nullif(trim(coalesce(p_display_name, '')), ''), v_auth_name, 'Thành viên'),
    coalesce(nullif(trim(coalesce(p_email, '')), ''), v_auth_email, '')
  )
  on conflict (unit_id, user_id) do update
    set linked_person_name = coalesce(excluded.linked_person_name, public.unit_members.linked_person_name),
        display_name = coalesce(nullif(excluded.display_name, ''), public.unit_members.display_name),
        email = coalesce(nullif(excluded.email, ''), public.unit_members.email)
  returning * into v_member;

  return jsonb_build_object(
    'unitId', v_unit.id,
    'unitName', v_unit.name,
    'inviteCode', v_unit.invite_code,
    'role', v_member.role,
    'linkedPersonName', v_member.linked_person_name,
    'isOwner', (v_unit.owner_id = v_uid)
  );
end;
$$;

-- RPC: rename unit (admin only)
create or replace function public.rename_unit(
  p_unit_id uuid,
  p_name text
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_clean text := trim(coalesce(p_name, ''));
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  if not public.is_unit_admin(p_unit_id) then
    raise exception 'Chỉ Admin mới có quyền đổi tên đơn vị';
  end if;
  if v_clean = '' then
    raise exception 'Tên đơn vị không được để trống';
  end if;

  update public.units
  set name = v_clean
  where id = p_unit_id;

  return v_clean;
end;
$$;

-- RPC: regenerate invite code (admin only)
create or replace function public.regenerate_unit_invite_code(
  p_unit_id uuid,
  p_new_code text
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_clean text := upper(trim(coalesce(p_new_code, '')));
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  if not public.is_unit_admin(p_unit_id) then
    raise exception 'Chỉ Admin mới có quyền đổi mã mời';
  end if;
  if v_clean = '' then
    raise exception 'Mã mời mới không hợp lệ';
  end if;

  update public.units
  set invite_code = v_clean
  where id = p_unit_id;

  return v_clean;
end;
$$;

-- RPC: update unit member role (admin only, protects owner & last admin)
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
declare
  v_owner_id uuid;
  v_admin_count int;
  v_current_role text;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  if not public.is_unit_admin(p_unit_id) then
    raise exception 'Chỉ Admin mới có quyền phân quyền thành viên';
  end if;
  if p_role not in ('admin', 'member') then
    raise exception 'Vai trò không hợp lệ';
  end if;

  select owner_id into v_owner_id from public.units where id = p_unit_id;
  if p_target_user_id = v_owner_id and p_role <> 'admin' then
    raise exception 'Không thể hạ quyền của Chủ đơn vị';
  end if;

  select role into v_current_role
  from public.unit_members
  where unit_id = p_unit_id and user_id = p_target_user_id;

  if v_current_role is null then
    raise exception 'Không tìm thấy thành viên trong đơn vị';
  end if;

  if v_current_role = 'admin' and p_role = 'member' then
    select count(*) into v_admin_count
    from public.unit_members
    where unit_id = p_unit_id and role = 'admin';
    if v_admin_count <= 1 then
      raise exception 'Đơn vị phải giữ lại ít nhất 1 Admin';
    end if;
  end if;

  update public.unit_members
  set role = p_role
  where unit_id = p_unit_id and user_id = p_target_user_id;

  return true;
end;
$$;

-- RPC: remove member or leave unit (owner cannot leave/be removed; must delete unit instead)
create or replace function public.remove_unit_member(
  p_unit_id uuid,
  p_target_user_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_owner_id uuid;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  select owner_id into v_owner_id from public.units where id = p_unit_id;
  if v_owner_id is null then
    raise exception 'Đơn vị không tồn tại';
  end if;

  if p_target_user_id = v_owner_id then
    raise exception 'Chủ đơn vị không thể tự rời hoặc bị xóa khỏi đơn vị';
  end if;

  if p_target_user_id <> v_uid and not public.is_unit_admin(p_unit_id) then
    raise exception 'Chỉ Admin mới có quyền mời thành viên ra khỏi đơn vị';
  end if;

  delete from public.unit_members
  where unit_id = p_unit_id and user_id = p_target_user_id;

  return true;
end;
$$;

-- RPC: delete unit (owner only)
create or replace function public.delete_unit(
  p_unit_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_owner_id uuid;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  select owner_id into v_owner_id from public.units where id = p_unit_id;
  if v_owner_id is null then
    raise exception 'Đơn vị không tồn tại';
  end if;

  if v_owner_id <> v_uid then
    raise exception 'Chỉ Chủ đơn vị mới có quyền xóa đơn vị';
  end if;

  delete from public.units where id = p_unit_id;
  return true;
end;
$$;

-- Enable realtime broadcasts for unit_states safely (idempotent)
do $$
begin
  alter publication supabase_realtime add table public.unit_states;
exception
  when duplicate_object then null;
end $$;
