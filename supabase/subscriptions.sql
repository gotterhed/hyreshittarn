-- Lägenhetsradarn: abonnemang och bevakningar med mejlutskick.
-- Kör efter schema.sql, admin.sql och hardening.sql. Filen går att köra flera gånger.
-- Regel: fritt antal bevakningar med betalplan, inga utan. Spärren gäller här, i utskicket och på sajten.

-- 1. Kontots abonnemang. En rad per konto; ingen rad = gratis.
--    Betalningen (t.ex. Stripe) ska skriva hit med service role. active_until null = tills vidare.
create table if not exists public.subscriptions (
  user_id       uuid primary key references auth.users (id) on delete cascade,
  plan          text not null check (plan in ('month', 'year', 'comp')),  -- comp = tilldelad utan betalning
  active_until  timestamptz,
  provider      text,
  provider_ref  text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
alter table public.subscriptions enable row level security;
revoke all on public.subscriptions from anon, authenticated;
grant select (user_id, plan, active_until) on public.subscriptions to authenticated;
grant select, insert, update, delete on public.subscriptions to service_role;
drop policy if exists "eget abonnemang läsa" on public.subscriptions;
create policy "eget abonnemang läsa" on public.subscriptions for select to authenticated using (auth.uid() = user_id);
-- Inga andra policys: ingen kan ge sig själv ett abonnemang.

create or replace function public.has_subscription(uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.subscriptions where user_id = uid and (active_until is null or active_until > now()));
$$;
revoke all on function public.has_subscription(uuid) from public, anon, authenticated;

-- 2. Skapa eller starta en bevakning kräver abonnemang. Pausa, avsluta och ta bort går alltid.
drop trigger if exists limit_searches on public.saved_searches;   -- den gamla gränsen på 10
drop function if exists public.limit_searches();
create or replace function public.require_subscription() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (tg_op = 'INSERT' or (new.active and not old.active)) and not public.has_subscription(new.user_id) then
    raise exception 'Betalplan krävs för bevakningar';
  end if;
  return new;
end $$;
revoke all on function public.require_subscription() from public, anon, authenticated;
drop trigger if exists require_subscription on public.saved_searches;
create trigger require_subscription before insert or update on public.saved_searches
  for each row execute function public.require_subscription();

-- 3. Utskicket (scraper/notify.js) får bara aktiva bevakningar från konton med abonnemang.
--    Går abonnemanget ut ligger bevakningarna kvar men mejlen slutar.
create or replace function public.searches_to_notify() returns setof public.saved_searches
language sql stable security definer set search_path = public as $$
  select s.* from public.saved_searches s where s.active and public.has_subscription(s.user_id);
$$;
revoke all on function public.searches_to_notify() from public, anon, authenticated;
grant execute on function public.searches_to_notify() to service_role;

-- 4. Rättigheter som utskicket saknade ("permission denied for table saved_searches").
grant select, update on public.saved_searches to service_role;
grant select, insert on public.notified to service_role;
grant execute on function public.cleanup_inactive() to service_role;

-- 5. Administratörer får bevakningar utan betalning, så att utskicket kan testas.
insert into public.subscriptions (user_id, plan, provider)
  select u.id, 'comp', 'admin' from auth.users u join public.admins a on lower(a.email) = lower(u.email)
  where u.email_confirmed_at is not null
on conflict (user_id) do nothing;

-- Ge ett konto abonnemang för hand (byt mejladress och datum):
-- insert into public.subscriptions (user_id, plan, active_until)
--   select id, 'comp', '2027-12-31' from auth.users where email = 'namn@mejl.se'
--   on conflict (user_id) do update set plan = excluded.plan, active_until = excluded.active_until, updated_at = now();
