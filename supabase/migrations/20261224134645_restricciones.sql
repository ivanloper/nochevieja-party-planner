-- Nochevieja · plazas limitadas, apodos únicos y fijos, y lista de correos invitados

-- ───────────── Lista de invitados ─────────────
-- Se rellena desde el panel de Supabase. Vacía = sin restricción de cuentas.
create table public.allowed_emails (
  email text primary key check (position('@' in email) > 1),
  created_at timestamptz not null default now()
);
alter table public.allowed_emails enable row level security;
revoke all on public.allowed_emails from anon, authenticated;
grant all on public.allowed_emails to service_role;

create function private.allowed_email(p_email text) returns boolean
language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.allowed_emails)
      or exists (select 1 from public.allowed_emails where lower(btrim(email)) = lower(btrim(coalesce(p_email, ''))))
$$;
revoke all on function private.allowed_email(text) from public, anon, authenticated;

-- Gancho de Auth «Before User Created»: quien no esté en la lista ni siquiera puede crear cuenta
create function public.before_user_created(event jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if private.allowed_email(event->'user'->>'email') then return '{}'::jsonb; end if;
  return jsonb_build_object('error', jsonb_build_object('http_code', 403, 'message', 'Esta cuenta no está en la lista de invitados'));
end $$;
revoke execute on function public.before_user_created(jsonb) from public, anon, authenticated;
grant execute on function public.before_user_created(jsonb) to supabase_auth_admin;

-- ───────────── Apodos ─────────────
-- «José  Luis», «jose luis» y «JOSE LUIS» son el mismo apodo
create function private.name_key(t text) returns text
language sql immutable set search_path = '' as $$
  select btrim(regexp_replace(translate(lower(normalize(t, NFC)), 'áàäâãéèëêíìïîóòöôõúùüûçñ', 'aaaaaeeeeiiiiooooouuuucn'), '\s+', ' ', 'g'))
$$;
revoke all on function private.name_key(text) from public, anon;
grant execute on function private.name_key(text) to authenticated, service_role;
create unique index members_apodo on public.members (event_id, private.name_key(display_name)) where deleted_at is null;

-- El apodo queda fijado: desde la app nadie lo cambia. Desde el panel (sin sesión) se puede corregir.
create or replace function private.guard_member() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.role is distinct from old.role or new.user_id is distinct from old.user_id or new.joined_at is distinct from old.joined_at then
    raise exception 'Cambio no permitido' using errcode = '42501';
  end if;
  if new.display_name is distinct from old.display_name and auth.uid() is not null then
    raise exception 'El apodo no se puede cambiar' using errcode = '42501';
  end if;
  if new.deleted_at is distinct from old.deleted_at then
    if old.role = 'owner' then raise exception 'La persona propietaria no puede salir del plan' using errcode = '42501'; end if;
    if new.deleted_at is null and not private.is_owner(old.event_id) then
      raise exception 'Cambio no permitido' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;

-- ───────────── Plazas ─────────────
create function private.limit_members() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.deleted_at is not null or (tg_op = 'UPDATE' and old.deleted_at is null) then return new; end if;
  -- Bloquea el plan para que dos altas a la vez no pasen del máximo
  perform 1 from public.events where id = new.event_id for no key update;
  if tg_op = 'INSERT' and not private.allowed_email((select email from auth.users where id = new.user_id)) then
    raise exception 'Tu cuenta no está en la lista de invitados' using errcode = '42501';
  end if;
  if (select count(*) from public.members where event_id = new.event_id and deleted_at is null) >= 17 then
    raise exception 'Ya sois 17: no caben más personas en este plan' using errcode = '42501';
  end if;
  if exists (select 1 from public.members where event_id = new.event_id and deleted_at is null and id <> new.id
             and private.name_key(display_name) = private.name_key(new.display_name)) then
    raise exception 'Ese apodo ya lo tiene otra persona. Elige otro' using errcode = '42501';
  end if;
  return new;
end $$;
revoke all on function private.limit_members() from public, anon;
create trigger limits before insert or update of deleted_at on public.members
  for each row execute function private.limit_members();
