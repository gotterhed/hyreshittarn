-- Lägenhetsradarn: säkerhetshärdning (granskning 2026-12-23).
-- Kör efter schema.sql och admin.sql. Filen går att köra flera gånger.

-- 1. Bevakningsmejl får bara gå till kontots egen mejladress.
--    Tidigare kunde en inloggad användare spara en bevakning med valfri adress i kolumnen email,
--    och då skickade notify.js bostadsmejl från vår domän till den adressen.
create or replace function public.force_search_email() returns trigger
language plpgsql security definer set search_path = public, auth as $$
begin
  select u.email into new.email from auth.users u where u.id = new.user_id;
  if new.email is null then raise exception 'Okänd användare'; end if;
  return new;
end $$;
revoke all on function public.force_search_email() from public, anon, authenticated;
drop trigger if exists force_search_email on public.saved_searches;
create trigger force_search_email before insert or update on public.saved_searches
  for each row execute function public.force_search_email();

-- Byter någon mejladress på sitt konto följer bevakningarna med.
create or replace function public.sync_search_email() returns trigger
language plpgsql security definer set search_path = public, auth as $$
begin
  if new.email is distinct from old.email and new.email is not null then
    update public.saved_searches set email = new.email where user_id = new.id;
  end if;
  return new;
end $$;
revoke all on function public.sync_search_email() from public, anon, authenticated;
drop trigger if exists sync_search_email on auth.users;
create trigger sync_search_email after update of email on auth.users
  for each row execute function public.sync_search_email();

-- 2. Rimliga storleksgränser på det användare själva skriver (gäller nya och ändrade rader).
alter table public.saved_searches drop constraint if exists saved_searches_name_len;
alter table public.saved_searches add constraint saved_searches_name_len check (char_length(name) <= 120) not valid;
alter table public.saved_searches drop constraint if exists saved_searches_filters_size;
alter table public.saved_searches add constraint saved_searches_filters_size check (pg_column_size(filters) < 8000) not valid;

-- 3. Statistiken: klienten får bara fylla i session, typ och meta, inte user_id eller tidpunkt.
revoke insert on public.usage_events from authenticated;
grant insert (session_id, kind, meta) on public.usage_events to authenticated;

-- 4. Ta bort rättigheter som webbens roller aldrig behöver (TRUNCATE går förbi RLS).
revoke truncate, trigger, references on all tables in schema public from anon, authenticated;
alter default privileges for role postgres in schema public revoke truncate, trigger, references on tables from anon, authenticated;

-- 5. Fast search_path på triggerfunktionen (Supabase Security Advisor).
alter function public.limit_searches() set search_path = public;

-- 6. Webbens roller ska inte kunna göra HTTP-anrop från databasen (pg_net).
--    Registreringsnotisen fungerar ändå, eftersom den körs som databasägaren.
revoke execute on all functions in schema net from anon, authenticated;
revoke usage on schema net from anon, authenticated;

-- 7. Registreringsnotisen: escapa allt användaren styr (mejl och ort) i mejlets HTML.
create or replace function public.html_escape(t text) returns text
language sql immutable set search_path = public as $$
  select replace(replace(replace(replace(replace(coalesce(t, ''), '&', '&amp;'), '<', '&lt;'), '>', '&gt;'), '"', '&quot;'), '''', '&#39;');
$$;
revoke all on function public.html_escape(text) from public, anon, authenticated;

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
          || '<p><b>' || public.html_escape(new.email) || '</b> skapade ett konto '
          || to_char(now() at time zone 'Europe/Stockholm', 'YYYY-MM-DD HH24:MI') || '.</p>'
          || '<p>Ort: ' || public.html_escape(coalesce(new.raw_user_meta_data->>'city', 'okänd'))
          || '<br>Antal användare totalt: ' || total || '</p>'
          || '<p><a href="https://lagenhetsradarn.se/admin.html">Öppna adminportalen →</a></p></div>'
      )
    );
  exception when others then
    raise warning 'notify_signup: %', sqlerrm;
  end;
  return new;
end $$;
revoke all on function public.notify_signup() from public, anon, authenticated;
