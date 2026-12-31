-- 博客第一阶段：用户资料表 + RLS
-- 在 Supabase Dashboard → SQL Editor 里执行一次。
-- 后续阶段（评论/点赞/发帖）在此基础上加表。

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text unique,
  display_name text,
  avatar_url text,
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- 所有人可读公开资料
drop policy if exists "profiles are viewable by everyone" on public.profiles;
create policy "profiles are viewable by everyone"
  on public.profiles for select using (true);

-- 登录用户只能新建/修改自己的资料，且不能把自己改成 admin
drop policy if exists "users can insert own profile" on public.profiles;
create policy "users can insert own profile"
  on public.profiles for insert
  with check (auth.uid() = id and role = 'user');

drop policy if exists "users can update own profile" on public.profiles;
create policy "users can update own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id and role = 'user');

-- Data API 角色权限（RLS 策略之外的表级授权，缺了会 permission denied）
grant select on public.profiles to anon, authenticated;
grant insert, update on public.profiles to authenticated;
