-- Hyreshittan: bevakningar (sparade sökningar) med mejlnotiser.
-- Kör hela filen i Supabase → SQL Editor → New query → Run.

create table if not exists public.saved_searches (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  email         text not null,
  name          text not null,
  filters       jsonb not null,
  active        boolean not null default true,
  unsub_token   uuid not null default gen_random_uuid(),
  created_at    timestamptz not null default now(),
  last_notified_at timestamptz
);

create index if not exists saved_searches_user_idx on public.saved_searches (user_id);

-- Vilka annonser som redan mejlats för en bevakning (så ingen får samma annons två gånger)
create table if not exists public.notified (
  search_id   uuid not null references public.saved_searches (id) on delete cascade,
  listing_id  text not null,
  sent_at     timestamptz not null default now(),
  primary key (search_id, listing_id)
);

-- Säkerhet: varje inloggad användare ser och ändrar bara sina egna bevakningar.
alter table public.saved_searches enable row level security;
alter table public.notified enable row level security;

drop policy if exists "egna bevakningar läsa" on public.saved_searches;
drop policy if exists "egna bevakningar skapa" on public.saved_searches;
drop policy if exists "egna bevakningar ändra" on public.saved_searches;
drop policy if exists "egna bevakningar ta bort" on public.saved_searches;
create policy "egna bevakningar läsa"    on public.saved_searches for select using (auth.uid() = user_id);
create policy "egna bevakningar skapa"   on public.saved_searches for insert with check (auth.uid() = user_id);
create policy "egna bevakningar ändra"   on public.saved_searches for update using (auth.uid() = user_id);
create policy "egna bevakningar ta bort" on public.saved_searches for delete using (auth.uid() = user_id);
-- notified: inga policys = bara notis-skriptet (service role) kommer åt tabellen.

-- Max 10 bevakningar per användare
create or replace function public.limit_searches() returns trigger language plpgsql as $$
begin
  if (select count(*) from public.saved_searches where user_id = new.user_id) >= 10 then
    raise exception 'Max 10 bevakningar per konto';
  end if;
  return new;
end $$;
drop trigger if exists limit_searches on public.saved_searches;
create trigger limit_searches before insert on public.saved_searches
  for each row execute function public.limit_searches();

-- Avsluta-länken i mejlen fungerar utan inloggning
create or replace function public.unsubscribe(token uuid) returns boolean
language sql security definer set search_path = public as $$
  update public.saved_searches set active = false where unsub_token = token returning true;
$$;
grant execute on function public.unsubscribe(uuid) to anon, authenticated;

-- Rätten att bli raderad: användaren raderar sitt eget konto (bevakningar och notislogg följer med via cascade)
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  if auth.uid() is null then raise exception 'Inte inloggad'; end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- Lagringstid: konton som inte loggat in på 24 månader raderas (anropas av notify.js)
create or replace function public.cleanup_inactive() returns integer
language sql security definer set search_path = public, auth as $$
  with d as (delete from auth.users where coalesce(last_sign_in_at, created_at) < now() - interval '24 months' returning 1)
  select count(*)::int from d;
$$;
revoke all on function public.cleanup_inactive() from public, anon, authenticated;

-- Annonsflödet: bara inloggade får läsa (sajten är låst för utloggade). Skrapan skriver med service role.
create table if not exists public.feed (
  id          int primary key,
  data        jsonb not null,
  updated_at  timestamptz not null default now()
);
alter table public.feed enable row level security;
drop policy if exists "inloggade läser annonser" on public.feed;
create policy "inloggade läser annonser" on public.feed for select to authenticated using (true);
revoke all on public.feed from anon;
grant select on public.feed to authenticated;
grant select, insert, update, delete on public.feed to service_role;
grant select, insert, update, delete on public.saved_searches to authenticated;
