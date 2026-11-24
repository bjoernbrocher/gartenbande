begin;

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  name text not null default '',
  nickname text not null default '',
  district text not null default 'Hemmingen-Westerfeld',
  rules_accepted boolean not null default false,
  is_admin boolean not null default false,
  status text not null default 'aktiv' check (status in ('aktiv', 'gesperrt')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.entries (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('moment', 'plants', 'lend', 'help', 'info', 'events', 'challenge')),
  type text not null default '',
  text text not null,
  district text not null default 'Hemmingen-Westerfeld',
  contact text not null default '',
  image_data text not null default '',
  approved boolean not null default true,
  user_id uuid not null references auth.users(id) on delete cascade,
  user_name text not null default 'Nachbar',
  created_at timestamptz not null default now()
);

-- Additive migration for the existing Gartenbande database.
alter table public.entries
  add column if not exists observed_at timestamptz,
  add column if not exists area text,
  add column if not exists resolution text,
  add column if not exists resolved_at timestamptz;

alter table public.entries drop constraint if exists entries_observation_fields;
alter table public.entries add constraint entries_observation_fields check (
  case when kind = 'info' and type = 'Außergewöhnliche Beobachtung' then
    observed_at is not null
    and area is not null and char_length(btrim(area)) between 1 and 80
    and char_length(btrim(text)) between 1 and 450
    and contact = '' and image_data = ''
    and ((resolution is null and resolved_at is null)
      or (approved and resolution is not null and resolved_at is not null
        and char_length(btrim(resolution)) between 1 and 450))
  else observed_at is null and area is null and resolution is null and resolved_at is null
  end
);

create table if not exists public.entry_reactions (
  id uuid primary key default gen_random_uuid(),
  entry_id uuid not null references public.entries(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  reaction text not null check (reaction in ('danke', 'gesehen', 'helfe', 'schoen')),
  created_at timestamptz not null default now(),
  unique(entry_id, user_id, reaction)
);

create table if not exists public.entry_comments (
  id uuid primary key default gen_random_uuid(),
  entry_id uuid not null references public.entries(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  user_name text not null default 'Nachbar',
  text text not null check (char_length(text) <= 240),
  created_at timestamptz not null default now()
);

create table if not exists public.village_plazas (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  active boolean not null default true,
  built_in boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.entries enable row level security;
alter table public.entry_reactions enable row level security;
alter table public.entry_comments enable row level security;
alter table public.village_plazas enable row level security;

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_touch_updated_at on public.profiles;
create trigger profiles_touch_updated_at
before update on public.profiles
for each row execute function public.touch_updated_at();

drop trigger if exists village_plazas_touch_updated_at on public.village_plazas;
create trigger village_plazas_touch_updated_at
before update on public.village_plazas
for each row execute function public.touch_updated_at();

create or replace function public.is_admin()
returns boolean
language sql
security definer
set search_path = public
as $$
  select coalesce(
    (select is_admin from public.profiles where id = auth.uid() and status = 'aktiv'),
    false
  );
$$;

create or replace function public.protect_profile_admin_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() = old.id and coalesce(old.is_admin, false) = false then
    new.is_admin = old.is_admin;
    new.status = old.status;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_protect_admin_fields on public.profiles;
create trigger profiles_protect_admin_fields
before update on public.profiles
for each row execute function public.protect_profile_admin_fields();

drop policy if exists "profiles_select_authenticated" on public.profiles;
create policy "profiles_select_authenticated"
on public.profiles for select
to authenticated
using (true);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
on public.profiles for insert
to authenticated
with check (id = auth.uid() and not is_admin and status = 'aktiv');

drop policy if exists "profiles_update_own_or_admin" on public.profiles;
create policy "profiles_update_own_or_admin"
on public.profiles for update
to authenticated
using (id = auth.uid() or public.is_admin())
with check (id = auth.uid() or public.is_admin());

drop policy if exists "entries_select_visible" on public.entries;
create policy "entries_select_visible"
on public.entries for select
to authenticated
using (
  user_id = auth.uid() or public.is_admin()
  or (approved and not (kind = 'info' and type = 'Außergewöhnliche Beobachtung'))
);

drop policy if exists "entries_insert_own" on public.entries;
create policy "entries_insert_own"
on public.entries for insert
to authenticated
with check (
  user_id = auth.uid()
  and (kind <> 'info' or not approved)
  and (
    not (kind = 'info' and type = 'Außergewöhnliche Beobachtung')
    or (observed_at <= now() and exists (
      select 1 from public.profiles
      where profiles.id = auth.uid() and profiles.status = 'aktiv' and profiles.rules_accepted
    ))
  )
);

drop policy if exists "entries_update_own_or_admin" on public.entries;
create policy "entries_update_own_or_admin"
on public.entries for update
to authenticated
using ((user_id = auth.uid() and kind <> 'info') or public.is_admin())
with check ((user_id = auth.uid() and kind <> 'info') or public.is_admin());

drop policy if exists "entries_delete_own_or_admin" on public.entries;
create policy "entries_delete_own_or_admin"
on public.entries for delete
to authenticated
using (user_id = auth.uid() or public.is_admin());

-- Members see the moderated message without the submitting account.
create or replace function public.dorfplatz_observations()
returns table (
  id uuid, kind text, type text, text text, district text,
  approved boolean, created_at timestamptz, observed_at timestamptz,
  area text, resolution text, resolved_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select e.id, e.kind, e.type, e.text, e.district,
         e.approved, e.created_at, e.observed_at, e.area, e.resolution, e.resolved_at
  from public.entries e
  where e.kind = 'info' and e.type = 'Außergewöhnliche Beobachtung' and e.approved
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.status = 'aktiv')
  order by coalesce(e.resolved_at, e.created_at) desc;
$$;

revoke all on function public.dorfplatz_observations() from public, anon;
grant execute on function public.dorfplatz_observations() to authenticated;

drop policy if exists "entry_reactions_select_authenticated" on public.entry_reactions;
create policy "entry_reactions_select_authenticated"
on public.entry_reactions for select
to authenticated
using (
  exists (
    select 1 from public.entries
    where entries.id = entry_reactions.entry_id
    and not (entries.kind = 'info' and entries.type = 'Außergewöhnliche Beobachtung')
    and (entries.approved or entries.user_id = auth.uid() or public.is_admin())
  )
);

drop policy if exists "entry_reactions_insert_own" on public.entry_reactions;
create policy "entry_reactions_insert_own"
on public.entry_reactions for insert
to authenticated
with check (
  user_id = auth.uid()
  and exists (
    select 1 from public.entries
    where entries.id = entry_reactions.entry_id
    and not (entries.kind = 'info' and entries.type = 'Außergewöhnliche Beobachtung')
    and (entries.approved or entries.user_id = auth.uid() or public.is_admin())
  )
);

drop policy if exists "entry_reactions_delete_own_or_admin" on public.entry_reactions;
create policy "entry_reactions_delete_own_or_admin"
on public.entry_reactions for delete
to authenticated
using (user_id = auth.uid() or public.is_admin());

drop policy if exists "entry_comments_select_authenticated" on public.entry_comments;
create policy "entry_comments_select_authenticated"
on public.entry_comments for select
to authenticated
using (
  exists (
    select 1 from public.entries
    where entries.id = entry_comments.entry_id
    and not (entries.kind = 'info' and entries.type = 'Außergewöhnliche Beobachtung')
    and (entries.approved or entries.user_id = auth.uid() or public.is_admin())
  )
);

drop policy if exists "entry_comments_insert_own" on public.entry_comments;
create policy "entry_comments_insert_own"
on public.entry_comments for insert
to authenticated
with check (
  user_id = auth.uid()
  and exists (
    select 1 from public.entries
    where entries.id = entry_comments.entry_id
    and not (entries.kind = 'info' and entries.type = 'Außergewöhnliche Beobachtung')
    and (entries.approved or entries.user_id = auth.uid() or public.is_admin())
  )
);

drop policy if exists "entry_comments_delete_own_or_admin" on public.entry_comments;
create policy "entry_comments_delete_own_or_admin"
on public.entry_comments for delete
to authenticated
using (user_id = auth.uid() or public.is_admin());

drop policy if exists "village_plazas_select_authenticated" on public.village_plazas;
create policy "village_plazas_select_authenticated"
on public.village_plazas for select
to authenticated
using (active or public.is_admin());

drop policy if exists "village_plazas_insert_admin" on public.village_plazas;
create policy "village_plazas_insert_admin"
on public.village_plazas for insert
to authenticated
with check (public.is_admin());

drop policy if exists "village_plazas_update_admin" on public.village_plazas;
create policy "village_plazas_update_admin"
on public.village_plazas for update
to authenticated
using (public.is_admin())
with check (public.is_admin());

insert into public.village_plazas (name, built_in)
values
  ('Hemmingen-Westerfeld', true),
  ('Hiddestorf', true),
  ('Arnum', true),
  ('Devese', true),
  ('Wilkenburg', true),
  ('Harkenbleck', true),
  ('Ohlendorf', true)
on conflict (name) do nothing;

create index if not exists entries_created_at_idx on public.entries (created_at desc);
create index if not exists entries_kind_idx on public.entries (kind);
create index if not exists entries_district_idx on public.entries (district);
create index if not exists entry_reactions_entry_id_idx on public.entry_reactions (entry_id);
create index if not exists entry_comments_entry_id_idx on public.entry_comments (entry_id);
create index if not exists entry_comments_created_at_idx on public.entry_comments (created_at);
create index if not exists village_plazas_name_idx on public.village_plazas (name);

-- Nach der ersten Anmeldung kannst du dich so zum Admin machen:
-- update public.profiles set is_admin = true where email = 'deine-mail@example.de';

commit;
