-- Multi-Unit Guard Groups, Personal Account Codes, Invitations & Identity Assignment
-- Run this migration in Supabase SQL Editor when deploying to production.

create extension if not exists pgcrypto;

-- 1. Personal User Profiles with unique Account ID (TK-XXXXXX)
create table if not exists public.user_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  account_code text not null unique,
  email text,
  full_name text,
  created_at timestamptz not null default now()
);

alter table public.user_profiles enable row level security;

drop policy if exists "user_profiles_select_own" on public.user_profiles;
create policy "user_profiles_select_own"
  on public.user_profiles for select
  using (user_id = auth.uid());

-- 2. Guard Groups (units), Members & States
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
  is_guest boolean not null default false,
  is_hidden boolean not null default false,
  joined_at timestamptz not null default now(),
  unique (unit_id, user_id)
);

alter table public.unit_members add column if not exists display_name text;
alter table public.unit_members add column if not exists email text;
alter table public.unit_members add column if not exists is_guest boolean not null default false;
alter table public.unit_members add column if not exists is_hidden boolean not null default false;
alter table public.unit_members add column if not exists access_code text;

create table if not exists public.unit_states (
  unit_id uuid primary key references public.units(id) on delete cascade,
  state_json jsonb not null,
  updated_at timestamptz not null default now()
);

-- 3. Direct Group Invitations (by Gmail/Email or TK-XXXXXX Account Code)
create table if not exists public.unit_invitations (
  id uuid primary key default gen_random_uuid(),
  unit_id uuid not null references public.units(id) on delete cascade,
  invited_by uuid not null references auth.users(id) on delete cascade,
  invited_by_name text,
  target_user_id uuid references auth.users(id) on delete cascade,
  target_email text,
  target_account_code text,
  status text not null check (status in ('pending', 'accepted', 'declined')) default 'pending',
  created_at timestamptz not null default now()
);

alter table public.units enable row level security;
alter table public.unit_members enable row level security;
alter table public.unit_states enable row level security;
alter table public.unit_invitations enable row level security;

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

-- Prevent non-admin members from escalating their own role via direct UPDATE, and protect owner role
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
    if auth.uid() is not null and not public.is_unit_admin(old.unit_id) then
      raise exception 'Chỉ Quản trị viên nhóm mới có quyền thay đổi vai trò thành viên';
    end if;

    select owner_id into v_owner_id from public.units where id = old.unit_id;
    if old.user_id = v_owner_id and new.role <> 'admin' then
      raise exception 'Không thể hạ quyền của Người lập nhóm';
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

-- Joined members cannot delete themselves; only group Admins can remove other members
drop policy if exists "unit_members_delete_admin" on public.unit_members;
create policy "unit_members_delete_admin"
  on public.unit_members for delete
  using (public.is_unit_admin(unit_id));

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

drop policy if exists "unit_invitations_select_participant" on public.unit_invitations;
create policy "unit_invitations_select_participant"
  on public.unit_invitations for select
  using (
    public.is_unit_member(unit_id)
    or target_user_id = auth.uid()
    or lower(coalesce(target_email, '')) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );

-- RPC: Ensure personal account profile & code (TK-XXXXXX)
create or replace function public.ensure_user_profile(
  p_account_code text,
  p_full_name text default null,
  p_email text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.user_profiles;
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

  insert into public.user_profiles (user_id, account_code, email, full_name)
  values (
    v_uid,
    upper(trim(p_account_code)),
    lower(coalesce(nullif(trim(coalesce(p_email, '')), ''), v_auth_email, '')),
    coalesce(nullif(trim(coalesce(p_full_name, '')), ''), v_auth_name, 'Thành viên')
  )
  on conflict (user_id) do update
    set email = coalesce(nullif(lower(trim(coalesce(p_email, ''))), ''), public.user_profiles.email),
        full_name = coalesce(nullif(trim(coalesce(p_full_name, '')), ''), public.user_profiles.full_name)
  returning * into v_row;

  return jsonb_build_object(
    'userId', v_row.user_id,
    'accountCode', v_row.account_code,
    'email', v_row.email,
    'fullName', v_row.full_name
  );
end;
$$;

-- Atomic RPC: create a new guard group, assign caller as Admin, and store initial state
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

  insert into public.unit_members (
    unit_id, user_id, role, linked_person_name, display_name, email, is_guest, is_hidden
  )
  values (
    v_unit.id,
    v_uid,
    'admin',
    nullif(trim(coalesce(p_linked_person_name, '')), ''),
    coalesce(nullif(trim(coalesce(p_display_name, '')), ''), v_auth_name, 'Quản trị viên'),
    coalesce(nullif(trim(coalesce(p_email, '')), ''), v_auth_email, ''),
    false,
    false
  );

  insert into public.unit_states (unit_id, state_json)
  values (v_unit.id, p_initial_state);

  return jsonb_build_object(
    'unitId', v_unit.id,
    'unitName', v_unit.name,
    'inviteCode', v_unit.invite_code,
    'role', 'admin',
    'linkedPersonName', nullif(trim(coalesce(p_linked_person_name, '')), ''),
    'isOwner', true,
    'isGuest', false,
    'isHidden', false
  );
end;
$$;

-- Atomic RPC: join an existing guard group by invite code (optional fallback)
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
    raise exception 'Mã nhóm không tồn tại';
  end if;

  insert into public.unit_members (
    unit_id, user_id, role, linked_person_name, display_name, email, is_guest, is_hidden
  )
  values (
    v_unit.id,
    v_uid,
    'member',
    nullif(trim(coalesce(p_linked_person_name, '')), ''),
    coalesce(nullif(trim(coalesce(p_display_name, '')), ''), v_auth_name, 'Thành viên'),
    coalesce(nullif(trim(coalesce(p_email, '')), ''), v_auth_email, ''),
    false,
    false
  )
  on conflict (unit_id, user_id) do update
    set linked_person_name = coalesce(excluded.linked_person_name, public.unit_members.linked_person_name),
        display_name = coalesce(nullif(excluded.display_name, ''), public.unit_members.display_name),
        email = coalesce(nullif(excluded.email, ''), public.unit_members.email),
        is_hidden = false
  returning * into v_member;

  return jsonb_build_object(
    'unitId', v_unit.id,
    'unitName', v_unit.name,
    'inviteCode', v_unit.invite_code,
    'role', v_member.role,
    'linkedPersonName', v_member.linked_person_name,
    'isOwner', (v_unit.owner_id = v_uid),
    'isGuest', v_member.is_guest,
    'isHidden', v_member.is_hidden
  );
end;
$$;

-- RPC: Invite user into guard group by Email/Gmail OR Personal Account Code (TK-XXXXXX)
create or replace function public.invite_user_to_unit(
  p_unit_id uuid,
  p_query text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_clean text := trim(coalesce(p_query, ''));
  v_unit public.units;
  v_inviter_name text;
  v_profile public.user_profiles;
  v_target_email text;
  v_inv public.unit_invitations;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;
  if not public.is_unit_admin(p_unit_id) then
    raise exception 'Chỉ Quản trị viên mới có quyền mời thành viên';
  end if;
  if v_clean = '' then
    raise exception 'Vui lòng nhập Gmail hoặc mã định danh tài khoản';
  end if;

  select * into v_unit from public.units where id = p_unit_id;
  if v_unit.id is null then
    raise exception 'Nhóm gác không tồn tại';
  end if;

  select coalesce(display_name, email, 'Quản trị viên') into v_inviter_name
  from public.unit_members
  where unit_id = p_unit_id and user_id = v_uid;

  select * into v_profile
  from public.user_profiles
  where upper(account_code) = upper(v_clean)
     or lower(coalesce(email, '')) = lower(v_clean)
  limit 1;

  if upper(v_clean) like 'TK-%' and v_profile.user_id is null then
    raise exception 'Không tìm thấy tài khoản với mã định danh này';
  end if;

  if v_profile.user_id is null and position('@' in v_clean) = 0 then
    raise exception 'Vui lòng nhập đúng Gmail hoặc mã định danh (vd: TK-XXXXXX)';
  end if;

  v_target_email := lower(coalesce(v_profile.email, case when position('@' in v_clean) > 0 then v_clean else null end));

  if v_profile.user_id is not null and exists (
    select 1 from public.unit_members where unit_id = p_unit_id and user_id = v_profile.user_id
  ) then
    raise exception 'Tài khoản này đã ở trong nhóm gác';
  end if;

  if v_target_email is not null and exists (
    select 1 from public.unit_members where unit_id = p_unit_id and lower(coalesce(email, '')) = v_target_email
  ) then
    raise exception 'Tài khoản này đã ở trong nhóm gác';
  end if;

  if exists (
    select 1 from public.unit_invitations
    where unit_id = p_unit_id
      and status = 'pending'
      and (
        (v_profile.user_id is not null and target_user_id = v_profile.user_id)
        or (v_target_email is not null and lower(coalesce(target_email, '')) = v_target_email)
      )
  ) then
    raise exception 'Đã gửi lời mời cho tài khoản này trước đó';
  end if;

  insert into public.unit_invitations (
    unit_id, invited_by, invited_by_name, target_user_id, target_email, target_account_code, status
  )
  values (
    p_unit_id,
    v_uid,
    coalesce(v_inviter_name, 'Quản trị viên'),
    v_profile.user_id,
    v_target_email,
    v_profile.account_code,
    'pending'
  )
  returning * into v_inv;

  return jsonb_build_object(
    'id', v_inv.id,
    'unitId', v_inv.unit_id,
    'unitName', v_unit.name,
    'invitedByUserId', v_inv.invited_by,
    'invitedByName', coalesce(v_inv.invited_by_name, 'Quản trị viên'),
    'targetUserId', v_inv.target_user_id,
    'targetEmail', v_inv.target_email,
    'targetAccountCode', v_inv.target_account_code,
    'status', v_inv.status,
    'createdAt', v_inv.created_at
  );
end;
$$;

-- RPC: List pending invitations addressed to caller
create or replace function public.list_my_pending_invitations()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_email text;
  v_code text;
begin
  if v_uid is null then
    return '[]'::jsonb;
  end if;

  select lower(email) into v_email from auth.users where id = v_uid;
  select account_code into v_code from public.user_profiles where user_id = v_uid;

  return coalesce((
    select jsonb_agg(
      jsonb_build_object(
        'id', i.id,
        'unitId', i.unit_id,
        'unitName', u.name,
        'invitedByUserId', i.invited_by,
        'invitedByName', coalesce(i.invited_by_name, 'Quản trị viên'),
        'targetUserId', i.target_user_id,
        'targetEmail', i.target_email,
        'targetAccountCode', i.target_account_code,
        'status', i.status,
        'createdAt', i.created_at
      )
      order by i.created_at desc
    )
    from public.unit_invitations i
    join public.units u on u.id = i.unit_id
    where i.status = 'pending'
      and (
        i.target_user_id = v_uid
        or (v_email is not null and lower(coalesce(i.target_email, '')) = v_email)
        or (v_code is not null and upper(coalesce(i.target_account_code, '')) = upper(v_code))
      )
  ), '[]'::jsonb);
end;
$$;

-- RPC: Accept or decline a pending group invitation
create or replace function public.respond_unit_invitation(
  p_invitation_id uuid,
  p_accept boolean,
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
  v_inv public.unit_invitations;
  v_unit public.units;
  v_member public.unit_members;
  v_auth_email text;
  v_auth_name text;
  v_code text;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  select lower(email), coalesce(raw_user_meta_data->>'full_name', raw_user_meta_data->>'name', split_part(email, '@', 1))
  into v_auth_email, v_auth_name
  from auth.users
  where id = v_uid;

  select account_code into v_code from public.user_profiles where user_id = v_uid;

  select * into v_inv
  from public.unit_invitations
  where id = p_invitation_id and status = 'pending';

  if v_inv.id is null then
    raise exception 'Lời mời không còn hiệu lực hoặc đã được xử lý';
  end if;

  if not (
    v_inv.target_user_id = v_uid
    or (v_auth_email is not null and lower(coalesce(v_inv.target_email, '')) = v_auth_email)
    or (v_code is not null and upper(coalesce(v_inv.target_account_code, '')) = upper(v_code))
  ) then
    raise exception 'Bạn không có quyền xử lý lời mời này';
  end if;

  if not p_accept then
    update public.unit_invitations
    set status = 'declined'
    where id = p_invitation_id;
    return null;
  end if;

  select * into v_unit from public.units where id = v_inv.unit_id;

  insert into public.unit_members (
    unit_id, user_id, role, linked_person_name, display_name, email, is_guest, is_hidden
  )
  values (
    v_inv.unit_id,
    v_uid,
    'member',
    null,
    coalesce(nullif(trim(coalesce(p_display_name, '')), ''), v_auth_name, 'Thành viên'),
    coalesce(nullif(lower(trim(coalesce(p_email, ''))), ''), v_auth_email, ''),
    false,
    false
  )
  on conflict (unit_id, user_id) do update
    set display_name = coalesce(nullif(excluded.display_name, ''), public.unit_members.display_name),
        email = coalesce(nullif(excluded.email, ''), public.unit_members.email),
        is_hidden = false
  returning * into v_member;

  update public.unit_invitations
  set status = 'accepted', target_user_id = v_uid
  where id = p_invitation_id;

  return jsonb_build_object(
    'unitId', v_unit.id,
    'unitName', v_unit.name,
    'inviteCode', v_unit.invite_code,
    'role', v_member.role,
    'linkedPersonName', v_member.linked_person_name,
    'isOwner', (v_unit.owner_id = v_uid),
    'isGuest', v_member.is_guest,
    'isHidden', v_member.is_hidden
  );
end;
$$;

-- RPC: Admin cancels a pending invitation
create or replace function public.cancel_unit_invitation(
  p_invitation_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_unit_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select unit_id into v_unit_id from public.unit_invitations where id = p_invitation_id;
  if v_unit_id is null then
    return false;
  end if;
  if not public.is_unit_admin(v_unit_id) then
    raise exception 'Chỉ Quản trị viên mới có quyền hủy lời mời';
  end if;

  delete from public.unit_invitations where id = p_invitation_id;
  return true;
end;
$$;

-- RPC: Member picks their personnel name OR switches to Guest mode
create or replace function public.set_my_unit_identity(
  p_unit_id uuid,
  p_linked_person_name text default null,
  p_is_guest boolean default false
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_clean text := nullif(trim(coalesce(p_linked_person_name, '')), '');
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;
  if not public.is_unit_member(p_unit_id) then
    raise exception 'Bạn không thuộc nhóm gác này';
  end if;

  update public.unit_members
  set linked_person_name = case when p_is_guest then null else v_clean end,
      is_guest = p_is_guest
  where unit_id = p_unit_id and user_id = v_uid;

  return true;
end;
$$;

-- RPC: Admin assigns any member to a personnel name (or switches them to Guest)
create or replace function public.admin_assign_member_person(
  p_unit_id uuid,
  p_target_user_id uuid,
  p_linked_person_name text default null,
  p_is_guest boolean default false
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_clean text := nullif(trim(coalesce(p_linked_person_name, '')), '');
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  if not public.is_unit_admin(p_unit_id) then
    raise exception 'Chỉ Quản trị viên mới có quyền gán tên quân số';
  end if;

  update public.unit_members
  set linked_person_name = case when p_is_guest then null else v_clean end,
      is_guest = p_is_guest
  where unit_id = p_unit_id and user_id = p_target_user_id;

  return true;
end;
$$;

-- RPC: Hide or Unhide a guard group for caller (members cannot leave groups)
create or replace function public.set_unit_hidden(
  p_unit_id uuid,
  p_hidden boolean
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  update public.unit_members
  set is_hidden = p_hidden
  where unit_id = p_unit_id and user_id = v_uid;

  return found;
end;
$$;

-- RPC: rename group (admin only)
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
    raise exception 'Chỉ Quản trị viên mới có quyền đổi tên nhóm';
  end if;
  if v_clean = '' then
    raise exception 'Tên nhóm gác không được để trống';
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
    raise exception 'Chỉ Quản trị viên mới có quyền đổi mã nhóm';
  end if;
  if v_clean = '' then
    raise exception 'Mã mới không hợp lệ';
  end if;

  update public.units
  set invite_code = v_clean
  where id = p_unit_id;

  return v_clean;
end;
$$;

-- RPC: update member role (admin only, protects owner & last admin)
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
    raise exception 'Chỉ Quản trị viên mới có quyền phân quyền thành viên';
  end if;
  if p_role not in ('admin', 'member') then
    raise exception 'Vai trò không hợp lệ';
  end if;

  select owner_id into v_owner_id from public.units where id = p_unit_id;
  if p_target_user_id = v_owner_id and p_role <> 'admin' then
    raise exception 'Không thể hạ quyền của Người lập nhóm';
  end if;

  select role into v_current_role
  from public.unit_members
  where unit_id = p_unit_id and user_id = p_target_user_id;

  if v_current_role is null then
    raise exception 'Không tìm thấy thành viên trong nhóm';
  end if;

  if v_current_role = 'admin' and p_role = 'member' then
    select count(*) into v_admin_count
    from public.unit_members
    where unit_id = p_unit_id and role = 'admin';
    if v_admin_count <= 1 then
      raise exception 'Nhóm gác phải giữ lại ít nhất 1 Quản trị viên';
    end if;
  end if;

  update public.unit_members
  set role = p_role
  where unit_id = p_unit_id and user_id = p_target_user_id;

  return true;
end;
$$;

-- RPC: Admin removes another non-owner member (regular members cannot leave; they hide instead)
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
  if not public.is_unit_admin(p_unit_id) then
    raise exception 'Thành viên không thể tự thoát nhóm; chỉ có thể Ẩn nhóm';
  end if;

  select owner_id into v_owner_id from public.units where id = p_unit_id;
  if v_owner_id is null then
    raise exception 'Nhóm gác không tồn tại';
  end if;
  if p_target_user_id = v_owner_id then
    raise exception 'Không thể xóa Người lập nhóm';
  end if;

  delete from public.unit_members
  where unit_id = p_unit_id and user_id = p_target_user_id;

  return true;
end;
$$;

-- RPC: Delete guard group (Admin or Owner)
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
    raise exception 'Nhóm gác không tồn tại';
  end if;

  if v_owner_id <> v_uid and not public.is_unit_admin(p_unit_id) then
    raise exception 'Chỉ Quản trị viên mới có quyền xóa nhóm gác';
  end if;

  delete from public.units where id = p_unit_id;
  return true;
end;
$$;

-- Reusable view-only access codes issued by group admins per personnel entry
create table if not exists public.unit_access_codes (
  id uuid primary key default gen_random_uuid(),
  unit_id uuid not null references public.units(id) on delete cascade,
  person_name text not null,
  code text not null unique,
  created_by_user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(unit_id, person_name)
);

alter table public.unit_access_codes enable row level security;

drop policy if exists "unit_access_codes_select_admin" on public.unit_access_codes;
create policy "unit_access_codes_select_admin"
  on public.unit_access_codes for select
  using (public.is_unit_admin(unit_id));

drop policy if exists "unit_access_codes_manage_admin" on public.unit_access_codes;
create policy "unit_access_codes_manage_admin"
  on public.unit_access_codes for all
  using (public.is_unit_admin(unit_id))
  with check (public.is_unit_admin(unit_id));

create or replace function public.list_unit_access_codes(p_unit_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_result jsonb;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  if not public.is_unit_admin(p_unit_id) then
    raise exception 'Chỉ Quản trị viên nhóm mới có quyền xem danh sách mã cấp';
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', id,
        'unitId', unit_id,
        'personName', person_name,
        'code', code,
        'createdByUserId', created_by_user_id,
        'createdAt', created_at,
        'updatedAt', updated_at
      )
      order by person_name asc
    ),
    '[]'::jsonb
  )
  into v_result
  from public.unit_access_codes
  where unit_id = p_unit_id;

  return v_result;
end;
$$;

create or replace function public.issue_unit_access_code(
  p_unit_id uuid,
  p_person_name text,
  p_code text,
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
  v_code text := upper(trim(coalesce(p_code, '')));
  v_row public.unit_access_codes;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  if not public.is_unit_admin(p_unit_id) then
    raise exception 'Chỉ Quản trị viên nhóm mới có quyền cấp mã đăng nhập';
  end if;

  if v_person = '' or v_code = '' then
    raise exception 'Thiếu tên quân nhân hoặc mã đăng nhập';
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
    delete from public.unit_members
    where unit_id = p_unit_id and access_code = v_row.code;

    update public.unit_access_codes
    set code = v_code,
        created_by_user_id = v_uid,
        updated_at = now()
    where id = v_row.id
    returning * into v_row;
  else
    insert into public.unit_access_codes (unit_id, person_name, code, created_by_user_id)
    values (p_unit_id, v_person, v_code, v_uid)
    returning * into v_row;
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
    delete from public.unit_members
    where unit_id = p_unit_id and access_code = v_code;
    return true;
  end if;

  return false;
end;
$$;

create or replace function public.rename_unit_access_code_person(
  p_unit_id uuid,
  p_old_name text,
  p_new_name text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_old text := trim(coalesce(p_old_name, ''));
  v_new text := trim(coalesce(p_new_name, ''));
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  if not public.is_unit_admin(p_unit_id) or v_old = '' or v_new = '' or v_old = v_new then
    return;
  end if;

  update public.unit_access_codes
  set person_name = v_new,
      updated_at = now()
  where unit_id = p_unit_id and person_name = v_old;

  update public.unit_members
  set linked_person_name = v_new,
      display_name = v_new
  where unit_id = p_unit_id
    and access_code is not null
    and linked_person_name = v_old;
end;
$$;

create or replace function public.redeem_unit_access_code(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_norm text;
  v_code_row public.unit_access_codes;
  v_unit public.units;
  v_member public.unit_members;
  v_auth_email text;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  v_norm := regexp_replace(upper(trim(coalesce(p_code, ''))), '[^A-Z0-9]', '', 'g');
  if length(v_norm) = 6 then
    v_norm := 'MC' || v_norm;
  end if;

  if v_norm = '' then
    raise exception 'Vui lòng nhập mã đăng nhập';
  end if;

  select * into v_code_row
  from public.unit_access_codes
  where regexp_replace(upper(code), '[^A-Z0-9]', '', 'g') = v_norm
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

  select email into v_auth_email from auth.users where id = v_uid;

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
      v_code_row.person_name,
      coalesce(v_auth_email, ''),
      false,
      false,
      v_code_row.code
    )
    returning * into v_member;
  else
    update public.unit_members
    set linked_person_name = v_code_row.person_name,
        display_name = case
          when role = 'admin' then coalesce(nullif(trim(display_name), ''), v_code_row.person_name)
          else v_code_row.person_name
        end,
        is_guest = false,
        is_hidden = false,
        access_code = case when role = 'admin' then access_code else v_code_row.code end
    where id = v_member.id
    returning * into v_member;
  end if;

  return jsonb_build_object(
    'unitId', v_unit.id,
    'unitName', v_unit.name,
    'inviteCode', v_unit.invite_code,
    'role', v_member.role,
    'linkedPersonName', v_member.linked_person_name,
    'displayName', coalesce(v_member.display_name, v_code_row.person_name),
    'email', v_member.email,
    'isGuest', coalesce(v_member.is_guest, false),
    'isHidden', coalesce(v_member.is_hidden, false),
    'joinedAt', v_member.joined_at
  );
end;
$$;

-- Enable realtime broadcasts for unit_states safely (idempotent)
do $$
begin
  alter publication supabase_realtime add table public.unit_states;
exception
  when duplicate_object then null;
end $$;
