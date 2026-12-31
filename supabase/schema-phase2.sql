-- 第二阶段：评论 + 点赞 + 举报（OmniAi 审查后臭狗核对简化版）
-- 评论登录直发、事后审核；软删除；触发器限流。

create or replace function public.is_admin() returns boolean
language sql security definer set search_path = public stable as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  post_slug text not null check (char_length(post_slug) between 1 and 200),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  content text not null check (char_length(btrim(content)) between 1 and 1000),
  status text not null default 'published' check (status in ('published','hidden','deleted')),
  created_at timestamptz not null default now()
);
create index if not exists comments_post_idx on public.comments (post_slug, created_at desc);
create index if not exists comments_user_idx on public.comments (user_id, created_at desc);
alter table public.comments enable row level security;
drop policy if exists "comments viewable" on public.comments;
create policy "comments viewable" on public.comments for select
  using (status = 'published' or user_id = auth.uid() or public.is_admin());
drop policy if exists "users insert own comments" on public.comments;
create policy "users insert own comments" on public.comments for insert
  with check (user_id = auth.uid() and status = 'published');
drop policy if exists "own or admin update comments" on public.comments;
create policy "own or admin update comments" on public.comments for update
  using (user_id = auth.uid() or public.is_admin())
  with check (status in ('published','hidden','deleted'));
grant select on public.comments to anon, authenticated;
grant insert (post_slug, content) on public.comments to authenticated;
grant update (status) on public.comments to authenticated;

create or replace function public.comment_rate_limit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.comments where user_id = new.user_id and created_at > now() - interval '30 seconds') then
    raise exception '评论太频繁，请稍后再试';
  end if;
  if (select count(*) from public.comments where user_id = new.user_id and created_at > now() - interval '10 minutes') >= 5 then
    raise exception '10 分钟内最多评论 5 条';
  end if;
  return new;
end $$;
drop trigger if exists comments_rate_limit on public.comments;
create trigger comments_rate_limit before insert on public.comments
  for each row execute function public.comment_rate_limit();

create table if not exists public.post_likes (
  post_slug text not null check (char_length(post_slug) between 1 and 200),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_slug, user_id)
);
alter table public.post_likes enable row level security;
drop policy if exists "likes viewable own" on public.post_likes;
create policy "likes viewable own" on public.post_likes for select using (user_id = auth.uid());
drop policy if exists "users like own" on public.post_likes;
create policy "users like own" on public.post_likes for insert with check (user_id = auth.uid());
drop policy if exists "users unlike own" on public.post_likes;
create policy "users unlike own" on public.post_likes for delete using (user_id = auth.uid());
grant select, delete on public.post_likes to authenticated;
grant insert (post_slug) on public.post_likes to authenticated;

create or replace function public.get_post_likes_count(p_post_slug text) returns bigint
language sql security definer set search_path = public stable as $$
  select count(*) from public.post_likes where post_slug = p_post_slug;
$$;
revoke all on function public.get_post_likes_count(text) from public;
grant execute on function public.get_post_likes_count(text) to anon, authenticated;

create table if not exists public.comment_reports (
  comment_id uuid not null references public.comments(id) on delete cascade,
  reporter_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  reason text check (char_length(reason) <= 500),
  created_at timestamptz not null default now(),
  primary key (comment_id, reporter_id)
);
alter table public.comment_reports enable row level security;
drop policy if exists "users report" on public.comment_reports;
create policy "users report" on public.comment_reports for insert with check (reporter_id = auth.uid());
drop policy if exists "admin view reports" on public.comment_reports;
create policy "admin view reports" on public.comment_reports for select using (public.is_admin());
grant insert (comment_id, reason) on public.comment_reports to authenticated;
grant select on public.comment_reports to authenticated;

-- 站长设为管理员
update public.profiles set role = 'admin' where username = 'lijianqiang666';

-- 修正 profiles 权限：列级授权防改 role，同时让 admin 登录时资料同步不被旧策略拦
drop policy if exists "users can update own profile" on public.profiles;
create policy "users can update own profile" on public.profiles for update
  using (auth.uid() = id) with check (auth.uid() = id);
revoke insert, update on public.profiles from authenticated;
grant insert (id, username, display_name, avatar_url) on public.profiles to authenticated;
grant update (username, display_name, avatar_url) on public.profiles to authenticated;
