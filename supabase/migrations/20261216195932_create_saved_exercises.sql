create table public.saved_exercises (
  user_id uuid primary key references auth.users(id) on delete cascade,
  exercises text[] not null,
  precautions text[] not null default '{}',
  updated_at timestamptz not null default now()
);

alter table public.saved_exercises enable row level security;
revoke all on public.saved_exercises from anon, authenticated;
grant select, insert, update on public.saved_exercises to authenticated;
create policy "Owners can read saved exercises" on public.saved_exercises for select to authenticated using ((select auth.uid()) = user_id);
create policy "Owners can insert saved exercises" on public.saved_exercises for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Owners can update saved exercises" on public.saved_exercises for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
