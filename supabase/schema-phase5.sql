create table if not exists public.page_views (
  id bigint generated always as identity primary key,
  path text not null check (char_length(path) <= 300),
  ip text check (char_length(ip) <= 64),
  ua text check (char_length(ua) <= 500),
  referrer text check (char_length(referrer) <= 500),
  created_at timestamptz not null default now()
);
alter table public.page_views enable row level security;
drop policy if exists "anyone insert views" on public.page_views;
create policy "anyone insert views" on public.page_views for insert to anon, authenticated with check (true);
drop policy if exists "admin read views" on public.page_views;
create policy "admin read views" on public.page_views for select to authenticated using (public.is_admin());
grant insert on public.page_views to anon, authenticated;
grant select on public.page_views to authenticated;
create index if not exists page_views_created_idx on public.page_views (created_at desc);
