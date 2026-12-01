-- Daily poop counter 💩. Each row is one tap. local_day and tz_offset_min are
-- the tapper's own calendar day and UTC offset, so each of us resets at our own
-- midnight, and the partner's phone can tell which day is "today" over there.
create table public.poops (
  id             bigint generated always as identity primary key,
  user_id        uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at     timestamptz not null default now(),
  local_day      date not null,
  tz_offset_min  smallint not null check (tz_offset_min between -840 and 840)
);

create index poops_user_day on public.poops (user_id, local_day);

alter table public.poops enable row level security;

create policy "poops: read own and partner"
  on public.poops for select to authenticated
  using (user_id = auth.uid() or user_id = public.my_partner());

create policy "poops: add own"
  on public.poops for insert to authenticated
  with check (user_id = auth.uid());

-- Undo a mistaken tap: only your own rows.
create policy "poops: remove own"
  on public.poops for delete to authenticated
  using (user_id = auth.uid());

revoke update on public.poops from authenticated, anon;

grant select on public.poops to backup_reader;

alter publication supabase_realtime add table public.poops;
