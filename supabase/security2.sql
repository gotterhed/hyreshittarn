-- Lägenhetsradarn: säkerhet, del 2 (granskning 2026-12-30).
-- Kör efter schema.sql, admin.sql, hardening.sql och subscriptions.sql. Filen går att köra flera gånger.

-- 1. Tvåstegsinloggning för admin. Har kontot en bekräftad kod-app krävs koden (aal2) för all admindata.
--    Utan kod-app fungerar det som förut, så ingen blir utelåst innan den är uppsatt.
--    Borttappad mobil: Supabase → Authentication → Users → kontot → ta bort MFA-faktorn.
create or replace function public.is_admin_account() returns boolean
language sql stable security definer set search_path = public, auth as $$
  select exists (
    select 1 from auth.users u join public.admins a on lower(a.email) = lower(u.email)
    where u.id = auth.uid() and u.email_confirmed_at is not null
  );
$$;
revoke all on function public.is_admin_account() from public, anon;
grant execute on function public.is_admin_account() to authenticated;   -- visar bara Admin-länken

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public, auth as $$
  select public.is_admin_account() and (
    coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
    or not exists (select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status = 'verified')
  );
$$;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- 2. Tak på statistikrader per konto och dygn, så att ingen kan fylla databasen. Vanlig användning ger högst
--    1 440 rader för tid plus klick. Rader över taket kastas tyst.
create or replace function public.limit_usage_events() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.usage_events where user_id = new.user_id and at > now() - interval '1 day') >= 3000 then
    return null;
  end if;
  return new;
end $$;
revoke all on function public.limit_usage_events() from public, anon, authenticated;
drop trigger if exists limit_usage_events on public.usage_events;
create trigger limit_usage_events before insert on public.usage_events
  for each row execute function public.limit_usage_events();

-- 3. Logg över vem som får admin eller betalplan, och när. Läses bara i SQL Editor.
--    Raderna för ett konto försvinner när kontot raderas.
create table if not exists public.change_log (
  id        bigserial primary key,
  at        timestamptz not null default now(),
  tbl       text not null,
  op        text not null,
  user_id   uuid references auth.users (id) on delete cascade,
  old_row   jsonb,
  new_row   jsonb,
  by_role   text not null default current_user
);
create index if not exists change_log_user_idx on public.change_log (user_id);
alter table public.change_log enable row level security;
revoke all on public.change_log from anon, authenticated, service_role;
revoke all on sequence public.change_log_id_seq from anon, authenticated, service_role;

create or replace function public.log_change() returns trigger
language plpgsql security definer set search_path = public, auth as $$
declare
  o jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  n jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  uid uuid;
begin
  if tg_table_name = 'admins' then
    select id into uid from auth.users where lower(email) = lower(coalesce(n, o) ->> 'email');
  else
    -- Raderas hela kontot finns användaren inte längre, och då ska inget sparas.
    select id into uid from auth.users where id = (coalesce(n, o) ->> 'user_id')::uuid;
    if uid is null then return null; end if;
  end if;
  insert into public.change_log (tbl, op, user_id, old_row, new_row, by_role)
    values (tg_table_name, tg_op, uid, o, n, session_user || '/' || coalesce(nullif(current_setting('role', true), 'none'), '-'));
  return null;
end $$;
revoke all on function public.log_change() from public, anon, authenticated;
drop trigger if exists log_change on public.admins;
create trigger log_change after insert or update or delete on public.admins
  for each row execute function public.log_change();
drop trigger if exists log_change on public.subscriptions;
create trigger log_change after insert or update or delete on public.subscriptions
  for each row execute function public.log_change();

-- 4. Underhållsrättigheter som webbens roller aldrig behöver.
revoke maintain on all tables in schema public from anon, authenticated;
alter default privileges for role postgres in schema public revoke maintain on tables from anon, authenticated;

-- Läs loggen: select * from public.change_log order by at desc limit 50;
