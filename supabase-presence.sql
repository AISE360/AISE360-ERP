-- ============================================================
-- Team presence: last-seen tracking for "who is online" display
-- Run in Supabase SQL editor (safe to re-run)
-- ============================================================

alter table profiles add column if not exists last_seen_at timestamptz;

create index if not exists idx_profiles_last_seen on profiles(last_seen_at);

do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'profiles') then
    alter publication supabase_realtime add table public.profiles;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'daily_logs') then
    alter publication supabase_realtime add table public.daily_logs;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'tasks') then
    alter publication supabase_realtime add table public.tasks;
  end if;
end $$;
