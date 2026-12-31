-- 第三阶段：用户发帖先审后发（OmniAi 审查后臭狗核对简化版）
create table if not exists public.user_posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 2 and 100),
  content text not null check (char_length(btrim(content)) between 10 and 10000),
  status text not null default 'pending' check (status in ('pending','approved','rejected','removed')),
  review_note text check (char_length(review_note) <= 500),
  reviewed_at timestamptz,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists user_posts_status_idx on public.user_posts (status, published_at desc);
create index if not exists user_posts_author_idx on public.user_posts (author_id, created_at desc);
alter table public.user_posts enable row level security;
drop policy if exists "posts viewable" on public.user_posts;
create policy "posts viewable" on public.user_posts for select
  using (status = 'approved' or author_id = auth.uid() or public.is_admin());
drop policy if exists "users create posts" on public.user_posts;
create policy "users create posts" on public.user_posts for insert
  with check (author_id = auth.uid() and status = 'pending');
drop policy if exists "authors edit posts" on public.user_posts;
create policy "authors edit posts" on public.user_posts for update
  using (author_id = auth.uid() and status <> 'removed')
  with check (author_id = auth.uid());
grant select on public.user_posts to anon, authenticated;
grant insert (title, content) on public.user_posts to authenticated;
grant update (title, content) on public.user_posts to authenticated;

create or replace function public.post_rate_limit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.user_posts where author_id = new.author_id and created_at > now() - interval '60 seconds') then
    raise exception '发帖太频繁，请稍后再试';
  end if;
  if (select count(*) from public.user_posts where author_id = new.author_id and created_at > now() - interval '1 day') >= 5 then
    raise exception '每天最多发 5 篇';
  end if;
  if (select count(*) from public.user_posts where author_id = new.author_id and status = 'pending') >= 3 then
    raise exception '待审核帖子最多 3 篇，请等站长审核';
  end if;
  return new;
end $$;
drop trigger if exists user_posts_rate_limit on public.user_posts;
create trigger user_posts_rate_limit before insert on public.user_posts
  for each row execute function public.post_rate_limit();

-- 作者编辑后自动回到待审核
create or replace function public.post_edit_resubmit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() = old.author_id and (new.title <> old.title or new.content <> old.content) then
    new.status := 'pending';
    new.published_at := null;
    new.review_note := null;
    new.reviewed_at := null;
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists user_posts_edit_resubmit on public.user_posts;
create trigger user_posts_edit_resubmit before update on public.user_posts
  for each row execute function public.post_edit_resubmit();

-- 站长审核 RPC（唯一能改 status 的通道）
create or replace function public.review_post(p_id uuid, p_action text, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception '只有站长能审核'; end if;
  if p_action not in ('approved','rejected','removed','pending') then raise exception '非法操作'; end if;
  update public.user_posts set
    status = p_action,
    review_note = p_note,
    reviewed_at = now(),
    published_at = case when p_action = 'approved' then now() else published_at end
  where id = p_id;
end $$;
revoke all on function public.review_post(uuid, text, text) from public;
grant execute on function public.review_post(uuid, text, text) to authenticated;

-- 社区帖子的评论只能发在已通过的帖子上
drop policy if exists "users insert own comments" on public.comments;
create policy "users insert own comments" on public.comments for insert
  with check (user_id = auth.uid() and status = 'published' and (
    post_slug not like 'community:%' or exists (
      select 1 from public.user_posts
      where id::text = substring(post_slug from 11) and status = 'approved'
    )
  ));
