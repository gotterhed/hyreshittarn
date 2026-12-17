-- Lägenhetsradarn: adminportal, användningsstatistik och mejlnotis vid ny registrering.
-- Kör hela filen i Supabase → SQL Editor. Lägg sedan till admin(s) separat (se längst ner).

-- ---------- Admins ----------
create table if not exists public.admins (
  email text primary key
);
alter table public.admins enable row level security;
-- inga policys: bara SQL-editorn och security definer-funktioner kommer åt tabellen
revoke all on public.admins from anon, authenticated;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public, auth as $$
  select exists (
    select 1 from auth.users u join public.admins a on lower(a.email) = lower(u.email)
    where u.id = auth.uid() and u.email_confirmed_at is not null
  );
$$;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- ---------- Användningsstatistik ----------
-- kind: view (sidvisning), beat (en minut aktiv tid), open (klick på annons), search (sparad bevakning)
create table if not exists public.usage_events (
  id          bigserial primary key,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  session_id  text not null,
  kind        text not null check (kind in ('view', 'beat', 'open', 'search')),
  meta        jsonb,
  at          timestamptz not null default now()
);
create index if not exists usage_events_at_idx on public.usage_events (at);
create index if not exists usage_events_user_idx on public.usage_events (user_id, at);
alter table public.usage_events enable row level security;
drop policy if exists "logga egen användning" on public.usage_events;
create policy "logga egen användning" on public.usage_events for insert to authenticated
  with check (user_id = auth.uid() and length(session_id) <= 64 and (meta is null or pg_column_size(meta) < 2000));
revoke all on public.usage_events from anon;
grant insert on public.usage_events to authenticated;
grant usage, select on sequence public.usage_events_id_seq to authenticated;

-- Lagringstid för statistiken: 13 månader. Körs tillsammans med cleanup_inactive.
create or replace function public.cleanup_inactive() returns integer
language sql security definer set search_path = public, auth as $$
  delete from public.usage_events where at < now() - interval '13 months';
  with d as (delete from auth.users where coalesce(last_sign_in_at, created_at) < now() - interval '24 months' returning 1)
  select count(*)::int from d;
$$;
revoke all on function public.cleanup_inactive() from public, anon, authenticated;

-- ---------- Statistik för adminportalen ----------
create or replace function public.admin_stats() returns jsonb
language plpgsql stable security definer set search_path = public, auth as $$
declare r jsonb;
begin
  if not public.is_admin() then raise exception 'Inte admin'; end if;
  with days as (select generate_series(current_date - 29, current_date, interval '1 day')::date d),
  ev as (select * from public.usage_events where at > now() - interval '30 days')
  select jsonb_build_object(
    'generated_at', now(),
    'users_total', (select count(*) from auth.users),
    'users_confirmed', (select count(*) from auth.users where email_confirmed_at is not null),
    'new_1d', (select count(*) from auth.users where created_at > now() - interval '1 day'),
    'new_7d', (select count(*) from auth.users where created_at > now() - interval '7 days'),
    'new_30d', (select count(*) from auth.users where created_at > now() - interval '30 days'),
    'active_1d', (select count(distinct user_id) from ev where at > now() - interval '1 day'),
    'active_7d', (select count(distinct user_id) from ev where at > now() - interval '7 days'),
    'active_30d', (select count(distinct user_id) from ev),
    'sessions_7d', (select count(distinct session_id) from ev where at > now() - interval '7 days'),
    'minutes_7d', (select count(*) from ev where kind = 'beat' and at > now() - interval '7 days'),
    'opens_7d', (select count(*) from ev where kind = 'open' and at > now() - interval '7 days'),
    'searches_total', (select count(*) from public.saved_searches),
    'searches_active', (select count(*) from public.saved_searches where active),
    'mails_30d', (select count(distinct (search_id, date_trunc('hour', sent_at))) from public.notified where sent_at > now() - interval '30 days'),
    'listings', (select (data->>'count')::int from public.feed where id = 1),
    'feed_updated_at', (select updated_at from public.feed where id = 1),
    'daily', (select jsonb_agg(jsonb_build_object(
        'day', d,
        'signups', (select count(*) from auth.users where created_at::date = d),
        'active', (select count(distinct user_id) from ev where at::date = d),
        'views', (select count(*) from ev where kind = 'view' and at::date = d),
        'minutes', (select count(*) from ev where kind = 'beat' and at::date = d),
        'opens', (select count(*) from ev where kind = 'open' and at::date = d)) order by d) from days),
    'hours', (select jsonb_agg(jsonb_build_object('h', h, 'n', (select count(*) from ev where kind = 'beat' and extract(hour from at at time zone 'Europe/Stockholm') = h)) order by h)
              from generate_series(0, 23) h),
    'cities', (select coalesce(jsonb_object_agg(c, n), '{}') from (select coalesce(raw_user_meta_data->>'city', 'okänd') c, count(*) n from auth.users group by 1) x),
    'top_landlords', (select coalesce(jsonb_agg(jsonb_build_object('name', name, 'n', n) order by n desc), '[]') from (
        select meta->>'landlord' as name, count(*) n from ev where kind = 'open' and meta ? 'landlord' group by 1 order by 2 desc limit 10) x),
    'users', (select coalesce(jsonb_agg(u order by u->>'created_at' desc), '[]') from (
        select jsonb_build_object(
          'email', au.email,
          'created_at', au.created_at,
          'confirmed', au.email_confirmed_at is not null,
          'last_sign_in_at', au.last_sign_in_at,
          'city', au.raw_user_meta_data->>'city',
          'last_seen', (select max(at) from public.usage_events e where e.user_id = au.id),
          'minutes_30d', (select count(*) from ev where ev.user_id = au.id and kind = 'beat'),
          'opens_30d', (select count(*) from ev where ev.user_id = au.id and kind = 'open'),
          'searches', (select count(*) from public.saved_searches s where s.user_id = au.id)) u
        from auth.users au order by au.created_at desc limit 500) x)
  ) into r;
  return r;
end $$;
revoke all on function public.admin_stats() from public, anon;
grant execute on function public.admin_stats() to authenticated;

-- ---------- Mejlnotis till admin när någon registrerar sig ----------
-- Skickas direkt via Resend från databasen (pg_net). Kräver en Vault-hemlighet med namnet
-- resend_api_key (Supabase → Project Settings → Vault). Saknas den skickas inget, och
-- registreringen påverkas aldrig av ett fel här.
create extension if not exists pg_net with schema extensions;

create or replace function public.notify_signup() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
declare
  k text;
  total int;
begin
  begin
    select decrypted_secret into k from vault.decrypted_secrets where name = 'resend_api_key' limit 1;
    if k is null then return new; end if;
    select count(*) into total from auth.users;
    perform net.http_post(
      url := 'https://api.resend.com/emails',
      headers := jsonb_build_object('Authorization', 'Bearer ' || k, 'Content-Type', 'application/json'),
      body := jsonb_build_object(
        'from', 'Lägenhetsradarn <notiser@lagenhetsradarn.se>',
        'to', jsonb_build_array('kontakt@lagenhetsradarn.se'),
        'subject', '🎉 Ny användare på Lägenhetsradarn (' || total || ' totalt)',
        'html', '<div style="font:16px Arial,sans-serif;color:#1a1530"><h2 style="margin:0 0 8px">Ny användare 🎉</h2>'
          || '<p><b>' || replace(replace(coalesce(new.email, ''), '<', '&lt;'), '>', '&gt;') || '</b> skapade ett konto '
          || to_char(now() at time zone 'Europe/Stockholm', 'YYYY-MM-DD HH24:MI') || '.</p>'
          || '<p>Ort: ' || coalesce(new.raw_user_meta_data->>'city', 'okänd') || '<br>Antal användare totalt: ' || total || '</p>'
          || '<p><a href="https://lagenhetsradarn.se/admin.html">Öppna adminportalen →</a></p></div>'
      )
    );
  exception when others then
    raise warning 'notify_signup: %', sqlerrm;
  end;
  return new;
end $$;
revoke all on function public.notify_signup() from public, anon, authenticated;

drop trigger if exists on_auth_user_created_notify on auth.users;
create trigger on_auth_user_created_notify after insert on auth.users
  for each row execute function public.notify_signup();

-- ---------- Lägg till admin (kör separat, byt mejladressen) ----------
-- insert into public.admins (email) values ('din@mejl.se') on conflict do nothing;
-- Resend-nyckeln till Vault (klistra in nyckeln själv):
-- select vault.create_secret('re_...', 'resend_api_key');
