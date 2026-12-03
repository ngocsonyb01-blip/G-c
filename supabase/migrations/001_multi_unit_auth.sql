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
  joined_at timestamptz not null default now(),
  unique (unit_id, user_id)
);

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
  p_initial_state jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_unit public.units;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  insert into public.units (name, invite_code, owner_id)
  values (trim(p_name), upper(trim(p_invite_code)), v_uid)
  returning * into v_unit;

  insert into public.unit_members (unit_id, user_id, role)
  values (v_unit.id, v_uid, 'admin');

  insert into public.unit_states (unit_id, state_json)
  values (v_unit.id, p_initial_state);

  return jsonb_build_object(
    'unitId', v_unit.id,
    'unitName', v_unit.name,
    'inviteCode', v_unit.invite_code,
    'role', 'admin'
  );
end;
$$;

-- Atomic RPC: join an existing unit by invite code
create or replace function public.join_unit_by_code(
  p_invite_code text,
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
  v_member public.unit_members;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  select * into v_unit
  from public.units
  where upper(invite_code) = upper(trim(p_invite_code))
  limit 1;

  if v_unit.id is null then
    raise exception 'Mã mời đơn vị không tồn tại';
  end if;

  insert into public.unit_members (unit_id, user_id, role, linked_person_name)
  values (v_unit.id, v_uid, 'member', p_linked_person_name)
  on conflict (unit_id, user_id) do update
    set linked_person_name = coalesce(excluded.linked_person_name, public.unit_members.linked_person_name)
  returning * into v_member;

  return jsonb_build_object(
    'unitId', v_unit.id,
    'unitName', v_unit.name,
    'inviteCode', v_unit.invite_code,
    'role', v_member.role,
    'linkedPersonName', v_member.linked_person_name
  );
end;
$$;

-- Enable realtime broadcasts for unit_states
alter publication supabase_realtime add table public.unit_states;
