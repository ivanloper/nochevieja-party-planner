-- Nochevieja · usuario permanente, sesiones por dispositivo, código de recuperación,
-- catálogo con respuesta individual, compra común con participantes y registro de compras.
-- Todo se comprueba aquí, no en la app.

-- ───────────── Un solo plan ─────────────
create table public.app_config (
  id boolean primary key default true check (id),
  single_event boolean not null default true
);
insert into public.app_config default values;
alter table public.app_config enable row level security;
revoke all on public.app_config from anon, authenticated;
grant all on public.app_config to service_role;

create function public.plan_exists() returns boolean
language sql stable security definer set search_path = '' as $$
  select (select single_event from public.app_config) and exists (select 1 from public.events)
$$;

-- ───────────── Usuario permanente ─────────────
alter table public.events add column session_days smallint not null default 90 check (session_days between 1 and 400);
alter table public.members add column username text;

-- «José Luis» → «jose.luis»
create function private.username_norm(t text) returns text
language sql immutable set search_path = '' as $$
  select btrim(left(regexp_replace(translate(lower(normalize(btrim(coalesce(t, '')), NFC)), 'áàäâãéèëêíìïîóòöôõúùüûçñ', 'aaaaaeeeeiiiiooooouuuucn'), '\s+', '.', 'g'), 30), '.')
$$;
create function private.username_from(t text) returns text
language sql immutable set search_path = '' as $$
  select coalesce(nullif(btrim(left(regexp_replace(private.username_norm(t), '[^a-z0-9]+', '.', 'g'), 26), '.'), ''), 'persona')
$$;

create function private.free_username(e uuid, base text) returns text
language plpgsql security definer set search_path = '' as $$
declare u text := base; n int := 1;
begin
  while exists (select 1 from public.members where event_id = e and deleted_at is null and username = u) loop
    n := n + 1; u := base || n;
  end loop;
  return u;
end $$;

do $$ declare r record; begin
  for r in select id, event_id, display_name from public.members order by (role = 'owner') desc, joined_at, id loop
    update public.members set username = private.free_username(r.event_id, private.username_from(r.display_name)) where id = r.id;
  end loop;
end $$;

alter table public.members alter column username set not null;
alter table public.members add constraint members_usuario_formato check (username ~ '^[a-z0-9][a-z0-9._-]{0,29}$');
create unique index members_usuario on public.members (event_id, username) where deleted_at is null;

create function private.set_username() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(btrim(new.username), '') = '' then
    new.username := private.free_username(new.event_id, private.username_from(new.display_name));
  else
    new.username := private.username_norm(new.username);
  end if;
  return new;
end $$;
create trigger username before insert on public.members for each row execute function private.set_username();

-- ───────────── Sesiones: una persona, varios dispositivos ─────────────
create table public.participant_sessions (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  member_id uuid not null,
  auth_user_id uuid not null references auth.users(id) on delete cascade,
  device_name text not null default '' check (char_length(device_name) <= 80),
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  foreign key (member_id, event_id) references public.members(id, event_id) on delete cascade
);
create unique index participant_sessions_activa on public.participant_sessions (auth_user_id, event_id) where revoked_at is null;
create index on public.participant_sessions (member_id, event_id);
create index on public.participant_sessions (event_id);

insert into public.participant_sessions(event_id, member_id, auth_user_id, last_seen_at, expires_at)
select event_id, id, user_id, coalesce(last_seen_at, now()), now() + interval '90 days'
from public.members where user_id is not null and deleted_at is null;

drop policy editar on public.members;
drop policy crear on public.members;
alter table public.members drop column user_id;

create or replace function private.my_member(e uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select s.member_id from public.participant_sessions s join public.members m on m.id = s.member_id
  where s.event_id = e and s.auth_user_id = (select auth.uid()) and s.revoked_at is null and s.expires_at > now() and m.deleted_at is null
$$;
create or replace function private.is_member(e uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.my_member(e) is not null
$$;
create or replace function private.is_owner(e uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.members m where m.id = private.my_member(e) and m.role = 'owner')
$$;

create policy crear on public.members for insert to authenticated
  with check (private.is_owner(event_id) and role = 'member' and claimed_at is null);
create policy editar on public.members for update to authenticated
  using (id = private.my_member(event_id) or private.is_owner(event_id))
  with check (id = private.my_member(event_id) or private.is_owner(event_id));

create function private.open_session(e uuid, m uuid, u uuid, device text) returns void
language plpgsql security definer set search_path = '' as $$
declare days int; party timestamptz;
begin
  select session_days, event_date into days, party from public.events where id = e;
  insert into public.participant_sessions(event_id, member_id, auth_user_id, device_name, expires_at)
  values (e, m, u, left(coalesce(device, ''), 80), greatest(party + interval '15 days', now() + make_interval(days => days)))
  on conflict (auth_user_id, event_id) where revoked_at is null
  do update set member_id = excluded.member_id, device_name = excluded.device_name, expires_at = excluded.expires_at, last_seen_at = now();
end $$;

alter table public.participant_sessions enable row level security;
revoke all on public.participant_sessions from anon, authenticated;
grant all on public.participant_sessions to service_role;
grant select on public.participant_sessions to authenticated;
create policy leer on public.participant_sessions for select to authenticated
  using (member_id = private.my_member(event_id) or private.is_owner(event_id));

-- ───────────── Códigos personales de recuperación ─────────────
create table public.recovery_codes (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  member_id uuid not null,
  code_hash bytea not null unique,
  created_at timestamptz not null default now(),
  revoked_at timestamptz,
  last_used_at timestamptz,
  foreign key (member_id, event_id) references public.members(id, event_id) on delete cascade
);
create unique index recovery_codes_activo on public.recovery_codes (member_id) where revoked_at is null;
create index on public.recovery_codes (member_id, event_id);
create index on public.recovery_codes (event_id);
alter table public.recovery_codes enable row level security;
revoke all on public.recovery_codes from anon, authenticated;
grant all on public.recovery_codes to service_role;
grant select (id, event_id, member_id, created_at, revoked_at, last_used_at) on public.recovery_codes to authenticated;
create policy leer on public.recovery_codes for select to authenticated
  using (member_id = private.my_member(event_id) or private.is_owner(event_id));

alter table private.claim_attempts add column member_id uuid;

create function private.random_code() returns text
language plpgsql volatile set search_path = '' as $$
declare b bytea := extensions.gen_random_bytes(16); c text := '';
  abc constant text := '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
begin
  for i in 0..15 loop
    c := c || substr(abc, get_byte(b, i) % 32 + 1, 1) || case when i in (3, 7, 11) then '-' else '' end;
  end loop;
  return c;
end $$;

create function public.new_recovery_code(p_event uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.my_member(p_event); c text := private.random_code();
begin
  if me is null then raise exception 'Cambio no permitido' using errcode = '42501'; end if;
  update public.recovery_codes set revoked_at = now() where member_id = me and revoked_at is null;
  insert into public.recovery_codes(event_id, member_id, code_hash) values (p_event, me, private.code_hash(c));
  return c;
end $$;

-- Devuelve el error como dato (sin excepción) para que los intentos fallidos queden contados
create function public.recover_access(p_username text, p_code text, p_device text default '') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); name text := private.username_norm(p_username); m public.members; r public.recovery_codes; other text;
  fail constant text := 'El usuario o el código no coinciden. Revisa que estén bien escritos o pide ayuda a quien organiza.';
begin
  if u is null then raise exception 'Hay que entrar primero' using errcode = '42501'; end if;
  delete from private.claim_attempts where at < now() - interval '1 day';
  if (select count(*) from private.claim_attempts where user_id = u and at > now() - interval '15 minutes') >= 8
     or (select count(*) from private.claim_attempts a join public.members x on x.id = a.member_id
         where x.username = name and x.deleted_at is null and a.at > now() - interval '15 minutes') >= 30 then
    return jsonb_build_object('ok', false, 'error', 'Demasiados intentos. Espera un cuarto de hora.');
  end if;
  select c.* into r from public.recovery_codes c join public.members x on x.id = c.member_id
   where c.code_hash = private.code_hash(p_code) and c.revoked_at is null and x.username = name and x.deleted_at is null for update of c;
  if not found then
    insert into private.claim_attempts(user_id, member_id)
    values (u, (select x.id from public.members x where x.username = name and x.deleted_at is null order by x.joined_at desc limit 1));
    return jsonb_build_object('ok', false, 'error', fail);
  end if;
  select * into m from public.members where id = r.member_id;
  select x.display_name into other from public.participant_sessions s join public.members x on x.id = s.member_id
   where s.event_id = r.event_id and s.auth_user_id = u and s.revoked_at is null and s.expires_at > now() and s.member_id <> r.member_id;
  if found then return jsonb_build_object('ok', false, 'error', format('Este dispositivo ya está dentro como %s. Cierra sesión primero.', other)); end if;
  perform private.open_session(r.event_id, m.id, u, p_device);
  update public.recovery_codes set last_used_at = now() where id = r.id;
  return jsonb_build_object('ok', true, 'event_id', r.event_id, 'member_id', m.id);
end $$;

-- ───────────── Sesiones: cerrar ─────────────
create function public.revoke_session(p_session uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare s public.participant_sessions;
begin
  select * into s from public.participant_sessions where id = p_session;
  if not found or not (s.member_id = private.my_member(s.event_id) or private.is_owner(s.event_id)) then
    raise exception 'Cambio no permitido' using errcode = '42501';
  end if;
  update public.participant_sessions set revoked_at = now() where id = s.id and revoked_at is null;
end $$;

create function public.revoke_other_sessions(p_event uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.my_member(p_event);
begin
  if me is null then raise exception 'Cambio no permitido' using errcode = '42501'; end if;
  update public.participant_sessions set revoked_at = now()
   where member_id = me and auth_user_id <> auth.uid() and revoked_at is null;
end $$;

create function public.sign_out(p_event uuid) returns void
language sql security definer set search_path = '' as $$
  update public.participant_sessions set revoked_at = now() where event_id = p_event and auth_user_id = auth.uid() and revoked_at is null
$$;

create or replace function public.seen(p_event uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.my_member(p_event); days int;
begin
  if me is null then return; end if;
  select session_days into days from public.events where id = p_event;
  update public.participant_sessions set last_seen_at = now(),
         expires_at = greatest(expires_at, now() + make_interval(days => days))
   where event_id = p_event and auth_user_id = auth.uid() and revoked_at is null and last_seen_at < now() - interval '2 minutes';
  update public.members set last_seen_at = now() where id = me and (last_seen_at is null or last_seen_at < now() - interval '2 minutes');
end $$;

-- ───────────── Alta, invitación y revocación ─────────────
create or replace function public.create_event(p_event jsonb, p_member jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); e uuid := (p_event->>'id')::uuid; single boolean;
begin
  if u is null then raise exception 'Hay que entrar primero' using errcode = '42501'; end if;
  -- El bloqueo evita que dos altas a la vez creen dos planes
  select single_event into single from public.app_config for update;
  if exists (select 1 from public.events where id = e) then
    if private.is_owner(e) then return; end if;  -- reintento tras un corte de red
    raise exception 'Evento no disponible' using errcode = '42501';
  end if;
  if single and exists (select 1 from public.events) then
    raise exception 'El plan ya está creado: entra con tu invitación o con tu usuario y código' using errcode = '42501';
  end if;
  if (select count(*) from public.events where created_by = u) >= 10 then
    raise exception 'Has llegado al máximo de planes' using errcode = '54000';
  end if;
  insert into public.events(id, name, guest_count, budget, grape_reserve, created_by)
  values (e, p_event->>'name', (p_event->>'guest_count')::int, (p_event->>'budget')::numeric, coalesce((p_event->>'grape_reserve')::int, 12), u);
  -- Fecha, zona horaria y plazas salen de src/party.config.ts; sin ellas valen las de la tabla
  update public.events set event_date = coalesce((p_event->>'event_date')::timestamptz, event_date), timezone = coalesce(p_event->>'timezone', timezone),
    max_members = coalesce((p_event->>'max_members')::smallint, max_members) where id = e;
  insert into public.members(id, event_id, display_name, username, avatar, diet, allergies, role, claimed_at, last_seen_at)
  values ((p_member->>'id')::uuid, e, p_member->>'display_name', p_member->>'username', coalesce(p_member->>'avatar','🎅'),
          coalesce(p_member->>'diet','omnivoro'), coalesce(p_member->>'allergies',''), 'owner', now(), now());
  perform private.open_session(e, (p_member->>'id')::uuid, u, p_member->>'device');
end $$;

create or replace function public.invite_member(p_member uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare m public.members; b bytea := extensions.gen_random_bytes(12); c text := '';
  abc constant text := '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
begin
  select * into m from public.members where id = p_member and deleted_at is null;
  if not found then raise exception 'Esa persona no está en el plan' using errcode = '42501'; end if;
  if not private.is_owner(m.event_id) then raise exception 'Solo quien organiza puede crear invitaciones' using errcode = '42501'; end if;
  for i in 0..11 loop
    c := c || substr(abc, get_byte(b, i) % 32 + 1, 1) || case when i in (3, 7) then '-' else '' end;
  end loop;
  update public.invitations set revoked_at = now() where member_id = m.id and used_at is null and revoked_at is null;
  insert into public.invitations(event_id, member_id, token_hash, created_by, expires_at)
  values (m.event_id, m.id, private.code_hash(c), auth.uid(), greatest((select event_date from public.events where id = m.event_id) + interval '1 day', now() + interval '30 days'));
  return c;
end $$;

create or replace function public.peek_invite(p_code text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('event', e.name, 'name', m.display_name, 'username', m.username, 'avatar', case when m.avatar like '%/%' then '🎅' else m.avatar end)
  from public.invitations i join public.events e on e.id = i.event_id join public.members m on m.id = i.member_id
  where i.token_hash = private.code_hash(p_code) and i.revoked_at is null and i.used_at is null and i.expires_at > now() and m.deleted_at is null
$$;

drop function public.claim_invite(text);
create function public.claim_invite(p_code text, p_nickname text default null, p_device text default '') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); h bytea := private.code_hash(p_code); inv public.invitations; m public.members; other text;
  nick text := btrim(regexp_replace(coalesce(p_nickname, ''), '\s+', ' ', 'g'));
begin
  if u is null then raise exception 'Hay que entrar primero' using errcode = '42501'; end if;
  delete from private.claim_attempts where at < now() - interval '1 day';
  if (select count(*) from private.claim_attempts where user_id = u and at > now() - interval '15 minutes') >= 8 then
    return jsonb_build_object('ok', false, 'error', 'Demasiados intentos. Espera un cuarto de hora.');
  end if;
  select * into inv from public.invitations where token_hash = h for update;
  if found and inv.used_by = u and inv.revoked_at is null then -- reintento tras un corte de red
    return jsonb_build_object('ok', true, 'event_id', inv.event_id, 'member_id', inv.member_id);
  end if;
  if not found or inv.revoked_at is not null or inv.used_at is not null or inv.expires_at <= now() then
    insert into private.claim_attempts(user_id) values (u);
    return jsonb_build_object('ok', false, 'error', 'Este código no vale: ya se ha usado, está anulado o está mal escrito. Pide otro a quien organiza.');
  end if;
  select * into m from public.members where id = inv.member_id;
  if m.deleted_at is not null then return jsonb_build_object('ok', false, 'error', 'Se ha retirado tu acceso a este plan'); end if;
  select x.display_name into other from public.participant_sessions s join public.members x on x.id = s.member_id
   where s.event_id = inv.event_id and s.auth_user_id = u and s.revoked_at is null and s.expires_at > now() and s.member_id <> m.id;
  if found then return jsonb_build_object('ok', false, 'error', format('Este dispositivo ya está dentro como %s. Cierra sesión para usar otra invitación.', other)); end if;
  perform set_config('nochevieja.join', 'on', true);
  update public.members set claimed_at = coalesce(claimed_at, now()), last_seen_at = now(),
         display_name = coalesce(nullif(left(nick, 40), ''), display_name) where id = m.id;
  perform set_config('nochevieja.join', 'off', true);
  perform private.open_session(inv.event_id, m.id, u, p_device);
  update public.invitations set used_at = now(), used_by = u where id = inv.id;
  if m.claimed_at is null then
    insert into public.activity(event_id, member_id, verb, subject, icon) values (inv.event_id, m.id, 'ya está', 'dentro de la fiesta', '🎉');
  end if;
  return jsonb_build_object('ok', true, 'event_id', inv.event_id, 'member_id', m.id);
end $$;

-- Revocar acceso: la plaza y sus aportaciones se conservan; invitaciones, sesiones y código dejan de valer
create or replace function public.reset_member(p_member uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare m public.members;
begin
  select * into m from public.members where id = p_member;
  if not found or not private.is_owner(m.event_id) or m.role = 'owner' then raise exception 'Cambio no permitido' using errcode = '42501'; end if;
  update public.invitations set revoked_at = now() where member_id = m.id and revoked_at is null;
  update public.participant_sessions set revoked_at = now() where member_id = m.id and revoked_at is null;
  update public.recovery_codes set revoked_at = now() where member_id = m.id and revoked_at is null;
  perform set_config('nochevieja.join', 'on', true);
  update public.members set claimed_at = null, last_seen_at = null where id = m.id;
  perform set_config('nochevieja.join', 'off', true);
end $$;

-- El apodo es de cada persona; el usuario y el rol no se tocan desde la app
create or replace function private.guard_member() returns trigger
language plpgsql security definer set search_path = '' as $$
declare admin boolean := private.is_owner(old.event_id);
begin
  if auth.uid() is null then return new; end if; -- desde el panel o al borrarse una sesión
  if new.username is distinct from old.username and current_setting('nochevieja.rename', true) is distinct from 'on' then
    raise exception 'El usuario no se puede cambiar' using errcode = '42501';
  end if;
  if new.role is distinct from old.role or new.joined_at is distinct from old.joined_at or new.claimed_at is distinct from old.claimed_at then
    raise exception 'Cambio no permitido' using errcode = '42501';
  end if;
  if new.deleted_at is distinct from old.deleted_at then
    if old.role = 'owner' then raise exception 'La persona propietaria no puede salir del plan' using errcode = '42501'; end if;
    if not admin then raise exception 'Cambio no permitido' using errcode = '42501'; end if;
  end if;
  return new;
end $$;

-- ───────────── Auditoría de cambios sobre registros ajenos ─────────────
alter table public.entry_audit
  add column entity text not null default 'items',
  add column reason text not null default '' check (char_length(reason) <= 300),
  add column owner_id uuid;
update public.entry_audit a set owner_id = i.owner_id from public.items i where i.id = a.entry_id;
drop policy leer on public.entry_audit;
create policy leer on public.entry_audit for select to authenticated using (
  private.is_owner(event_id) or owner_id = private.my_member(event_id)
  or (entity = 'items' and exists (select 1 from public.items i where i.id = entry_id and i.owner_id = private.my_member(entry_audit.event_id))));

create function public.rename_user(p_member uuid, p_username text, p_reason text default '') returns void
language plpgsql security definer set search_path = '' as $$
declare m public.members; name text := private.username_norm(p_username);
begin
  select * into m from public.members where id = p_member and deleted_at is null;
  if not found or not private.is_owner(m.event_id) then raise exception 'Solo quien organiza puede cambiar un usuario' using errcode = '42501'; end if;
  if name !~ '^[a-z0-9][a-z0-9._-]{0,29}$' then raise exception 'El usuario solo admite letras, números, puntos y guiones' using errcode = '23514'; end if;
  if name = m.username then return; end if;
  if exists (select 1 from public.members where event_id = m.event_id and deleted_at is null and id <> m.id and username = name) then
    raise exception 'Ese usuario ya existe' using errcode = '23505';
  end if;
  perform set_config('nochevieja.rename', 'on', true);
  update public.members set username = name where id = m.id;
  perform set_config('nochevieja.rename', 'off', true);
  insert into public.entry_audit(event_id, entry_id, entity, owner_id, actor_id, action, subject, previous, changes, reason)
  values (m.event_id, m.id, 'members', m.id, private.my_member(m.event_id), 'usuario cambiado', m.display_name,
          jsonb_build_object('username', m.username), jsonb_build_object('username', name), left(coalesce(p_reason, ''), 300));
end $$;

create function public.annotate_audit(p_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.entry_audit set reason = left(btrim(coalesce(p_reason, '')), 300) where id = p_id and private.is_owner(event_id);
  if not found then raise exception 'Cambio no permitido' using errcode = '42501'; end if;
end $$;

create function private.audit_other() returns trigger
language plpgsql security definer set search_path = '' as $$
declare me uuid; o jsonb := to_jsonb(old); n jsonb := to_jsonb(new); who uuid; entry uuid; prev jsonb; chg jsonb; child boolean;
begin
  if auth.uid() is null or current_setting('nochevieja.join', true) = 'on' or current_setting('nochevieja.rename', true) = 'on'
     or current_setting('nochevieja.derive', true) = 'on' then return new; end if;
  me := private.my_member(old.event_id);
  child := tg_table_name in ('responses', 'purchase_members', 'purchases');
  who := (case when tg_table_name = 'members' then o->>'id' when child then o->>'member_id' else o->>'created_by' end)::uuid;
  if who is null or who is not distinct from me then return new; end if;
  select coalesce(jsonb_object_agg(k, o->k), '{}'), coalesce(jsonb_object_agg(k, n->k), '{}') into prev, chg
    from jsonb_object_keys(n) k where n->k is distinct from o->k and k not in ('updated_at', 'version', 'sort_order', 'last_seen_at', 'claimed_at');
  if chg = '{}'::jsonb then return new; end if;
  entry := (case when child then o->>'item_id' else o->>'id' end)::uuid;
  insert into public.entry_audit(event_id, entry_id, entity, owner_id, actor_id, action, subject, previous, changes)
  values (old.event_id, entry, tg_table_name, who, me,
    case when n->>'deleted_at' is distinct from o->>'deleted_at' then case when n->>'deleted_at' is null then 'recuperado' else 'eliminado' end else 'modificado' end,
    coalesce(o->>'name', o->>'display_name', o->>'question', o->>'store', (select name from public.items where id = entry), ''), prev, chg);
  return new;
end $$;
do $$ declare t text; begin
  foreach t in array array['members','lists','receipts','recipes','photos','polls','compliments'] loop
    execute format('create trigger audit after update on public.%I for each row execute function private.audit_other()', t);
  end loop;
end $$;

-- ───────────── Aportaciones: catálogo en vez de «quiero» ─────────────
alter table public.items disable trigger user;

-- «No lo hay» y «Cancelar esta petición» desaparecen: lo anterior se conserva en la auditoría
insert into public.entry_audit(event_id, entry_id, owner_id, action, subject, previous, changes)
select event_id, id, owner_id, case status when 'cancelado' then 'archivado' else 'modificado' end, name,
       jsonb_build_object('status', status), jsonb_build_object('status', 'pendiente')
from public.items where status in ('no_disponible', 'cancelado');
update public.items set deleted_at = coalesce(deleted_at, now()) where status = 'cancelado';
update public.items set status = case when assigned_to is null then 'pendiente' else 'asignado' end, completed = false
 where status in ('no_disponible', 'cancelado');

alter table public.items drop constraint items_entry_type_check, drop constraint items_dueno, drop constraint items_estado;
alter table public.items add column description text not null default '' check (char_length(description) <= 500);
alter table public.items alter column entry_type set default 'product';

-- ───────────── Respuestas, participantes y compras ─────────────
create table public.responses (
  id text primary key,
  event_id uuid not null references public.events(id) on delete cascade,
  item_id uuid not null,
  member_id uuid not null,
  response text not null check (response in ('quiero', 'paso')),
  quantity numeric(10,3) not null default 1 check (quantity > 0 and quantity <= 100000),
  unit text not null default '' check (char_length(unit) <= 20),
  brand text not null default '' check (char_length(brand) <= 60),
  alternatives text not null default '' check (char_length(alternatives) <= 200),
  notes text not null default '' check (char_length(notes) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  check (id = item_id::text || ':' || member_id::text),
  unique (item_id, member_id),
  foreign key (item_id, event_id) references public.items(id, event_id) on delete cascade,
  foreign key (member_id, event_id) references public.members(id, event_id)
);
create table public.purchase_members (
  id text primary key,
  event_id uuid not null references public.events(id) on delete cascade,
  item_id uuid not null,
  member_id uuid not null,
  status text not null default 'invitado' check (status in ('invitado', 'confirmado', 'no_participa')),
  quantity numeric(10,3) check (quantity > 0 and quantity <= 100000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  check (id = item_id::text || ':' || member_id::text),
  unique (item_id, member_id),
  foreign key (item_id, event_id) references public.items(id, event_id) on delete cascade,
  foreign key (member_id, event_id) references public.members(id, event_id)
);
create table public.purchases (
  id uuid primary key,
  event_id uuid not null references public.events(id) on delete cascade,
  item_id uuid not null,
  member_id uuid not null,
  quantity numeric(10,3) not null check (quantity > 0 and quantity <= 100000),
  unit text not null default '' check (char_length(unit) <= 20),
  price numeric(10,2) check (price >= 0),
  brand text not null default '' check (char_length(brand) <= 60),
  notes text not null default '' check (char_length(notes) <= 500),
  surplus boolean not null default false,
  receipt_id uuid references public.receipts(id) on delete set null,
  bought_at timestamptz not null default now(),
  delivered_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  foreign key (item_id, event_id) references public.items(id, event_id) on delete cascade,
  foreign key (member_id, event_id) references public.members(id, event_id)
);
create index on public.responses (event_id);
create index on public.responses (member_id, event_id);
create index on public.purchase_members (event_id);
create index on public.purchase_members (member_id, event_id);
create index on public.purchases (event_id);
create index on public.purchases (item_id, event_id);
create index on public.purchases (member_id, event_id);
create index on public.purchases (receipt_id);

-- Datos anteriores: cada «quiero» pasa a ser un producto del catálogo con la respuesta de su dueño
insert into public.responses(id, event_id, item_id, member_id, response, quantity, unit, brand, alternatives, notes, created_at)
select id || ':' || owner_id, event_id, id, owner_id, 'quiero', greatest(least(quantity, 100000), 1), left(unit, 20), brand, brand_alternatives, left(notes, 500), created_at
from public.items where entry_type = 'want' and owner_id is not null;
update public.items set entry_type = 'product' where entry_type = 'want';
-- Lo que el plan traía de serie no es una compra común que haya propuesto nadie: va al catálogo
update public.items set entry_type = 'product' where entry_type = 'common' and created_by is null;
-- Las compras comunes que sí se propusieron tienen como participante a quien las creó
insert into public.purchase_members(id, event_id, item_id, member_id, status)
select id || ':' || created_by, event_id, id, created_by, 'confirmado' from public.items where entry_type = 'common' and created_by is not null;
-- Lo que ya constaba como comprado queda registrado a nombre de quien lo compró
insert into public.purchases(id, event_id, item_id, member_id, quantity, unit, price, brand, surplus, receipt_id, bought_at)
select gen_random_uuid(), i.event_id, i.id,
       coalesce(i.completed_by, i.paid_by, i.assigned_to, (select m.id from public.members m where m.event_id = i.event_id and m.role = 'owner' limit 1)),
       least(case when i.bought_quantity > 0 then i.bought_quantity else i.quantity end, 100000), left(i.unit, 20), i.price, left(i.bought_brand, 60), false, i.receipt_id,
       coalesce(i.completed_at, i.updated_at)
from public.items i
where i.entry_type in ('product', 'common') and (i.status in ('comprado', 'recibido') or i.bought_quantity > 0)
  and (case when i.bought_quantity > 0 then i.bought_quantity else i.quantity end) > 0;
update public.items i set status = 'parcial'
 where entry_type in ('product', 'common') and status = 'en_compra' and exists (select 1 from public.purchases p where p.item_id = i.id);

alter table public.items
  add constraint items_entry_type_check check (entry_type in ('product', 'bring', 'common', 'task')),
  add constraint items_dueno check (entry_type <> 'bring' or owner_id is not null),
  add constraint items_estado check (case entry_type
    when 'bring' then status in ('llevare','confirmado','preparado','llevado','disponible')
    when 'task' then status in ('pendiente','hecho')
    else status in ('pendiente','asignado','en_compra','parcial','comprado','recibido') end);
alter table public.items enable trigger user;

-- ───────────── Lo pedido, lo cubierto y lo comprado, por unidad ─────────────
create function private.requested(p_item uuid) returns table(unit text, qty numeric)
language sql stable security definer set search_path = '' as $$
  with q as (
    select private.unit_key(r.unit) u, r.quantity n from public.responses r
    join public.members m on m.id = r.member_id and m.deleted_at is null
    join public.items i on i.id = r.item_id and i.entry_type = 'product'
    where r.item_id = p_item and r.response = 'quiero' and r.deleted_at is null)
  select u, sum(n) from q group by u
  union all
  select private.unit_key(i.unit), i.quantity from public.items i where i.id = p_item and not exists (select 1 from q)
$$;
create function private.bought(p_item uuid) returns table(unit text, qty numeric)
language sql stable security definer set search_path = '' as $$
  select private.unit_key(p.unit), sum(p.quantity) from public.purchases p where p.item_id = p_item and p.deleted_at is null group by 1
$$;
create function private.covered(p_item uuid) returns table(unit text, qty numeric)
language sql stable security definer set search_path = '' as $$
  select private.unit_key(s.unit), sum(c.quantity) from public.entry_coverage c join public.items s on s.id = c.supply_id
  where c.want_id = p_item and c.deleted_at is null group by 1
$$;

-- El estado de una compra lo deduce la base de datos de sus registros
create function private.refresh_item(p_item uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare i public.items; n int; delivered int; total numeric; full_ boolean; st text; who uuid;
begin
  select * into i from public.items where id = p_item for no key update;
  if not found or i.entry_type not in ('product', 'common') then return; end if;
  -- Si ya hace falta menos de lo que se había cubierto, la cobertura se retira
  update public.entry_coverage c set deleted_at = now()
   where c.want_id = i.id and c.deleted_at is null and exists (
     select 1 from public.items s where s.id = c.supply_id and
       coalesce((select x.qty from private.covered(i.id) x where x.unit = private.unit_key(s.unit)), 0)
       > coalesce((select x.qty from private.requested(i.id) x where x.unit = private.unit_key(s.unit)), 0));
  select count(*), coalesce(sum(quantity), 0), count(delivered_at) into n, total, delivered
    from public.purchases where item_id = i.id and deleted_at is null;
  select not exists (select 1 from private.requested(i.id) r
    where coalesce((select b.qty from private.bought(i.id) b where b.unit = r.unit), 0)
        + coalesce((select c.qty from private.covered(i.id) c where c.unit = r.unit), 0) < r.qty) into full_;
  st := case when n > 0 and full_ then case when delivered = n then 'recibido' else 'comprado' end
             when n > 0 then 'parcial'
             when i.assigned_to is null then 'pendiente'
             when i.status = 'en_compra' then 'en_compra' else 'asignado' end;
  select member_id into who from public.purchases where item_id = i.id and deleted_at is null order by bought_at desc, created_at desc limit 1;
  if (i.status, i.bought_quantity, i.completed) is distinct from (st, total, st in ('comprado', 'recibido')) then
    perform set_config('nochevieja.derive', 'on', true);
    update public.items set status = st, bought_quantity = total, completed = st in ('comprado', 'recibido'),
           completed_by = case when st in ('comprado', 'recibido') then who end,
           completed_at = case when st in ('comprado', 'recibido') then coalesce(completed_at, now()) end
     where id = i.id;
    perform set_config('nochevieja.derive', 'off', true);
  end if;
end $$;

create or replace function private.guard_item() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  app boolean := auth.uid() is not null;
  me uuid;
  admin boolean;
  mine boolean;
  shop boolean := new.entry_type in ('product', 'common');
  -- Lo único que puede tocar quien no es dueño: la compra
  shopping constant text[] := array['assigned_to','status','completed','completed_by','completed_at','bought_quantity','bought_brand','price','paid_by','receipt_id','sort_order','updated_at','version','deleted_by'];
begin
  -- Cambio calculado por la propia base de datos a partir de las compras
  if tg_op = 'UPDATE' and current_setting('nochevieja.derive', true) = 'on' then
    new.version := old.version + 1;
    return new;
  end if;
  me := private.my_member(new.event_id);
  admin := private.is_owner(new.event_id);
  if tg_op = 'INSERT' then
    if app then
      if not admin then
        if (new.owner_id is not null and new.owner_id is distinct from me) or (new.created_by is not null and new.created_by is distinct from me) then
          raise exception 'Solo puedes añadir cosas a tu nombre' using errcode = '42501';
        end if;
        if new.assigned_to is not null and new.assigned_to is distinct from me then
          raise exception 'Solo puedes asignarte cosas a ti' using errcode = '42501';
        end if;
        new.owner_id := me; new.created_by := me;
      else
        if new.entry_type = 'bring' or (shop and new.created_by is not null) then new.owner_id := coalesce(new.owner_id, me); end if;
        if new.created_by is not null then new.created_by := me; end if;
      end if;
      if shop and (new.completed or new.bought_quantity <> 0 or new.status not in ('pendiente', 'asignado', 'en_compra')) then
        raise exception 'Para marcarlo como comprado, registra la compra' using errcode = '42501';
      end if;
    end if;
  elsif app then
    mine := old.owner_id is not distinct from me and me is not null;
    if new.created_by is distinct from old.created_by or new.entry_type is distinct from old.entry_type then
      raise exception 'Cambio no permitido' using errcode = '42501';
    end if;
    if new.owner_id is distinct from old.owner_id and not admin then
      raise exception 'No se puede cambiar de quién es' using errcode = '42501';
    end if;
    if new.assigned_to is distinct from old.assigned_to and not admin then
      if old.assigned_to is not null and old.assigned_to <> me then raise exception 'Ya se encarga otra persona' using errcode = '42501'; end if;
      if new.assigned_to is not null and new.assigned_to <> me and old.assigned_to is distinct from me then
        raise exception 'Solo puedes asignarte cosas a ti' using errcode = '42501';
      end if;
    end if;
    if shop and (new.completed is distinct from old.completed or new.bought_quantity is distinct from old.bought_quantity
                 or (new.status is distinct from old.status and new.status in ('parcial', 'comprado', 'recibido'))) then
      raise exception 'Para marcarlo como comprado, registra la compra' using errcode = '42501';
    end if;
    -- Reordenar una lista no cambia nada de nadie
    if not mine and not admin and (to_jsonb(new) - array['sort_order','updated_at','version','deleted_by'])
       is distinct from (to_jsonb(old) - array['sort_order','updated_at','version','deleted_by']) then
      if old.entry_type = 'task' and old.owner_id is not null and old.assigned_to is distinct from me then
        raise exception 'Es la tarea de otra persona' using errcode = '42501';
      end if;
      if old.entry_type = 'bring' then raise exception 'Solo puede cambiarlo quien lo lleva' using errcode = '42501'; end if;
      if (to_jsonb(new) - shopping) is distinct from (to_jsonb(old) - shopping) then
        raise exception 'Solo puede cambiarlo quien lo ha añadido' using errcode = '42501';
      end if;
      if old.assigned_to is not null and old.assigned_to <> me and (new.status, new.price, new.paid_by, new.receipt_id)
         is distinct from (old.status, old.price, old.paid_by, old.receipt_id) then
        raise exception 'Se encarga otra persona' using errcode = '42501';
      end if;
    end if;
    if old.deleted_at is not null and new.deleted_at is null and not admin
       and old.deleted_at < now() - make_interval(days => (select trash_days::int from public.events where id = old.event_id)) then
      raise exception 'Ya ha pasado el plazo para recuperarlo' using errcode = '42501';
    end if;
    new.deleted_by := case when new.deleted_at is not distinct from old.deleted_at then old.deleted_by when new.deleted_at is null then null else me end;
  end if;

  -- Estado y «hecho» siempre de acuerdo, venga el cambio de donde venga
  if new.entry_type = 'bring' then
    if tg_op = 'UPDATE' and new.completed is distinct from old.completed and new.status is not distinct from old.status then
      new.status := case when new.completed then 'llevado' else 'preparado' end;
    end if;
    if new.status = 'pendiente' then new.status := case when new.completed then 'llevado' else 'llevare' end; end if;
    new.completed := new.status in ('llevado','disponible');
  elsif new.entry_type = 'task' then
    if (tg_op = 'INSERT' and new.completed) or (tg_op = 'UPDATE' and new.completed is distinct from old.completed and new.status is not distinct from old.status) then
      new.status := case when new.completed then 'hecho' else 'pendiente' end;
    end if;
    new.completed := new.status = 'hecho';
  else
    if new.status = 'pendiente' and new.assigned_to is not null then new.status := 'asignado'; end if;
    if new.status in ('asignado', 'en_compra') and new.assigned_to is null then new.status := 'pendiente'; end if;
  end if;
  if new.completed then
    if tg_op = 'INSERT' or not old.completed then
      new.completed_at := coalesce(new.completed_at, now());
      if app and not admin then new.completed_by := me; else new.completed_by := coalesce(new.completed_by, me); end if;
    end if;
  else new.completed_at := null; new.completed_by := null;
  end if;

  if tg_op = 'UPDATE' then
    new.version := old.version + 1;
    -- Todo cambio sobre algo ajeno queda registrado, también el de quien organiza
    if app and old.owner_id is not null and old.owner_id is distinct from me then
      insert into public.entry_audit(event_id, entry_id, owner_id, actor_id, action, subject, previous, changes)
      select old.event_id, old.id, old.owner_id, me,
        case when new.deleted_at is distinct from old.deleted_at then case when new.deleted_at is null then 'recuperado' else 'eliminado' end else 'modificado' end,
        old.name, coalesce(jsonb_object_agg(k, to_jsonb(old)->k), '{}'), coalesce(jsonb_object_agg(k, to_jsonb(new)->k), '{}')
      from jsonb_object_keys(to_jsonb(new)) k
      where to_jsonb(new)->k is distinct from to_jsonb(old)->k and k not in ('updated_at','version','sort_order')
      having count(*) > 0;
    end if;
  end if;
  return new;
end $$;

create function private.derive_item() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.refresh_item(new.id);
  return null;
end $$;
create trigger derive after update of quantity, unit, assigned_to, status on public.items for each row
  when (current_setting('nochevieja.derive', true) is distinct from 'on') execute function private.derive_item();

create function private.derive_child() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.refresh_item(new.item_id);
  return null;
end $$;

-- ───────────── Reglas de respuestas, participantes y compras ─────────────
create function private.live_item(p_item uuid, p_event uuid) returns public.items
language plpgsql security definer set search_path = '' as $$
declare i public.items;
begin
  -- El bloqueo pone en fila las operaciones simultáneas sobre el mismo producto
  select * into i from public.items where id = p_item and event_id = p_event for no key update;
  if not found or i.deleted_at is not null then raise exception 'Ese producto ya no está' using errcode = '42501'; end if;
  return i;
end $$;

create function private.guard_response() returns trigger
language plpgsql security definer set search_path = '' as $$
declare i public.items;
begin
  if auth.uid() is null then return new; end if;
  if tg_op = 'UPDATE' and (new.item_id <> old.item_id or new.member_id <> old.member_id) then
    raise exception 'Cambio no permitido' using errcode = '42501';
  end if;
  i := private.live_item(new.item_id, new.event_id);
  if i.entry_type <> 'product' then raise exception 'Cambio no permitido' using errcode = '42501'; end if;
  return new;
end $$;

create function private.guard_purchase_member() returns trigger
language plpgsql security definer set search_path = '' as $$
declare i public.items; me uuid; admin boolean; self boolean;
begin
  if auth.uid() is null then return new; end if;
  if tg_op = 'UPDATE' and (new.item_id <> old.item_id or new.member_id <> old.member_id) then
    raise exception 'Cambio no permitido' using errcode = '42501';
  end if;
  i := private.live_item(new.item_id, new.event_id);
  if i.entry_type <> 'common' then raise exception 'Cambio no permitido' using errcode = '42501'; end if;
  me := private.my_member(new.event_id); admin := private.is_owner(new.event_id); self := new.member_id = me;
  if not self and not admin then
    if i.owner_id is distinct from me then raise exception 'Solo quien la propuso elige a los participantes' using errcode = '42501'; end if;
    if (tg_op = 'INSERT' and new.status <> 'invitado') or (tg_op = 'UPDATE' and new.status <> old.status and new.status <> 'invitado') then
      raise exception 'Cada persona confirma su propia participación' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;

create function private.guard_purchase() returns trigger
language plpgsql security definer set search_path = '' as $$
declare i public.items; me uuid; admin boolean; u text; req numeric; have numeric;
begin
  if tg_op = 'UPDATE' and auth.uid() is not null and (new.item_id <> old.item_id or new.member_id <> old.member_id) then
    raise exception 'Cambio no permitido' using errcode = '42501';
  end if;
  if auth.uid() is null then return new; end if;
  -- Entregar o anular una compra no vuelve a pasar el control de cantidades
  if new.deleted_at is not null or (tg_op = 'UPDATE' and old.deleted_at is null
     and (new.quantity, new.unit, new.surplus) is not distinct from (old.quantity, old.unit, old.surplus)) then
    return new;
  end if;
  i := private.live_item(new.item_id, new.event_id);
  if i.entry_type not in ('product', 'common') then raise exception 'Cambio no permitido' using errcode = '42501'; end if;
  me := private.my_member(new.event_id); admin := private.is_owner(new.event_id);
  if i.assigned_to is not null and i.assigned_to <> new.member_id and not admin then
    raise exception 'Se encarga otra persona: pídele que te lo pase' using errcode = '42501';
  end if;
  if not new.surplus then
    u := private.unit_key(new.unit);
    req := coalesce((select x.qty from private.requested(i.id) x where x.unit = u), 0);
    have := coalesce((select sum(p.quantity) from public.purchases p where p.item_id = i.id and p.deleted_at is null and p.id <> new.id and private.unit_key(p.unit) = u), 0)
          + coalesce((select x.qty from private.covered(i.id) x where x.unit = u), 0);
    if req = 0 then raise exception 'Nadie lo ha pedido en esa unidad: márcalo como excedente' using errcode = '42501'; end if;
    if have + new.quantity > req then raise exception 'Es más de lo pedido: márcalo como excedente' using errcode = '42501'; end if;
  end if;
  return new;
end $$;

create trigger guard before insert or update on public.responses for each row execute function private.guard_response();
create trigger guard before insert or update on public.purchase_members for each row execute function private.guard_purchase_member();
create trigger guard before insert or update on public.purchases for each row execute function private.guard_purchase();
do $$ declare t text; begin
  foreach t in array array['responses','purchase_members','purchases'] loop
    execute format('create trigger touch before insert or update on public.%I for each row execute function private.touch()', t);
    execute format('create trigger audit after update on public.%I for each row execute function private.audit_other()', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('grant select, insert, update on public.%I to authenticated', t);
    -- Lo que cuelga de un producto privado es tan privado como el producto
    execute format('create policy leer on public.%I for select to authenticated using (private.is_member(event_id) and exists (select 1 from public.items i where i.id = item_id))', t);
  end loop;
end $$;
create trigger derive after insert or update on public.responses for each row execute function private.derive_child();
create trigger derive after insert or update on public.purchases for each row execute function private.derive_child();

create policy crear on public.responses for insert to authenticated
  with check (member_id = private.my_member(event_id) or private.is_owner(event_id));
create policy editar on public.responses for update to authenticated
  using (member_id = private.my_member(event_id) or private.is_owner(event_id))
  with check (member_id = private.my_member(event_id) or private.is_owner(event_id));

create policy crear on public.purchase_members for insert to authenticated with check (
  member_id = private.my_member(event_id) or private.is_owner(event_id)
  or exists (select 1 from public.items i where i.id = item_id and i.owner_id = private.my_member(purchase_members.event_id)));
create policy editar on public.purchase_members for update to authenticated using (
  member_id = private.my_member(event_id) or private.is_owner(event_id)
  or exists (select 1 from public.items i where i.id = item_id and i.owner_id = private.my_member(purchase_members.event_id)))
  with check (private.is_member(event_id));

create policy crear on public.purchases for insert to authenticated
  with check (member_id = private.my_member(event_id) or private.is_owner(event_id));
create policy editar on public.purchases for update to authenticated
  using (member_id = private.my_member(event_id) or private.is_owner(event_id))
  with check (member_id = private.my_member(event_id) or private.is_owner(event_id));

-- ───────────── Cobertura con las reglas nuevas ─────────────
create or replace function private.drop_coverage() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.entry_coverage c set deleted_at = now() where c.deleted_at is null and (
    (c.supply_id = new.id and (new.deleted_at is not null or not new.shareable or private.unit_key(new.unit) <> private.unit_key(old.unit)
      or new.quantity < (select sum(quantity) from public.entry_coverage x where x.supply_id = new.id and x.deleted_at is null)))
    or (c.want_id = new.id and (new.deleted_at is not null or private.unit_key(new.unit) <> private.unit_key(old.unit))));
  return new;
end $$;

create or replace function private.guard_coverage() returns trigger
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.my_member(new.event_id); admin boolean := private.is_owner(new.event_id);
  s public.items; w public.items; u text; req numeric; done numeric;
begin
  if pg_trigger_depth() > 1 then return new; end if; -- la está retirando el propio servidor
  if tg_op = 'UPDATE' then
    if new.want_id <> old.want_id or new.supply_id <> old.supply_id then raise exception 'Cambio no permitido' using errcode = '42501'; end if;
    if new.deleted_at is not null then -- soltar la cobertura
      if auth.uid() is not null and not admin and not exists (select 1 from public.items where id in (old.want_id, old.supply_id) and owner_id = me) then
        raise exception 'Cambio no permitido' using errcode = '42501';
      end if;
      return new;
    end if;
  end if;
  select * into s from public.items where id = new.supply_id and event_id = new.event_id for update;
  select * into w from public.items where id = new.want_id and event_id = new.event_id for update;
  if s.id is null or w.id is null or s.entry_type <> 'bring' or s.deleted_at is not null or not s.shareable then
    raise exception 'Eso no se puede compartir' using errcode = '42501';
  end if;
  if w.entry_type not in ('product', 'common') or w.deleted_at is not null then
    raise exception 'Esa petición ya no está activa' using errcode = '42501';
  end if;
  u := private.unit_key(s.unit);
  req := coalesce((select x.qty from private.requested(w.id) x where x.unit = u), 0);
  if req = 0 then raise exception 'Las unidades no coinciden' using errcode = '42501'; end if;
  -- Marcarlo como compartible es el permiso de quien lo lleva: puede reservarlo quien lo necesita
  if auth.uid() is not null and not admin and s.owner_id is distinct from me and w.owner_id is distinct from me
     and not exists (select 1 from public.responses r where r.item_id = w.id and r.member_id = me and r.response = 'quiero' and r.deleted_at is null) then
    raise exception 'Solo puede confirmarlo quien lo lleva o quien lo ha pedido' using errcode = '42501';
  end if;
  if new.quantity + coalesce((select sum(quantity) from public.entry_coverage where supply_id = s.id and deleted_at is null and id <> new.id), 0) > s.quantity then
    raise exception 'No queda suficiente de esa aportación' using errcode = '42501';
  end if;
  done := coalesce((select x.qty from private.bought(w.id) x where x.unit = u), 0)
        + coalesce((select sum(c.quantity) from public.entry_coverage c join public.items y on y.id = c.supply_id
                    where c.want_id = w.id and c.deleted_at is null and c.id <> new.id and private.unit_key(y.unit) = u), 0);
  if new.quantity + done > req then raise exception 'Es más de lo que hace falta' using errcode = '42501'; end if;
  new.confirmed_by := coalesce(me, new.confirmed_by);
  return new;
end $$;
create function private.derive_coverage() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.refresh_item(new.want_id);
  return null;
end $$;
create trigger derive after insert or update on public.entry_coverage for each row execute function private.derive_coverage();

-- ───────────── Actividad ─────────────
create or replace function private.log_activity() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v text; s text; i text; who uuid := private.my_member(new.event_id); it public.items;
begin
  if who is null or current_setting('nochevieja.derive', true) = 'on' then return new; end if;
  if tg_table_name = 'items' then
    if new.visibility = 'privado' then return new; end if; -- lo privado no se anuncia
    s := trim(new.name || ' ' || new.brand); i := new.icon;
    if tg_op = 'INSERT' then
      -- Lo que trae el plan de serie no lo ha añadido nadie: no se anuncia
      v := case when new.created_by is null then null when new.entry_type = 'product' then 'ha añadido'
        when new.entry_type = 'bring' then 'lleva' when new.entry_type = 'task' then 'ha apuntado la tarea' else 'propone comprar' end;
    elsif new.deleted_at is not null and old.deleted_at is null then v := 'ha quitado';
    elsif new.entry_type in ('bring', 'task') and new.completed and not old.completed then v := case new.entry_type when 'bring' then 'ya ha traído' else 'ha hecho' end;
    elsif new.entry_type in ('bring', 'task') and old.completed and not new.completed then v := 'ha vuelto a dejar pendiente';
    elsif new.status = 'confirmado' and old.status <> 'confirmado' then v := 'confirma que lleva';
    elsif new.assigned_to is distinct from old.assigned_to and new.assigned_to = who then v := 'se encarga de';
    end if;
  elsif tg_table_name in ('responses', 'purchase_members', 'purchases') then
    select * into it from public.items where id = new.item_id;
    if it.visibility = 'privado' or new.member_id <> who then return new; end if;
    s := trim(it.name || ' ' || it.brand); i := it.icon;
    if tg_table_name = 'purchases' then v := case when tg_op = 'INSERT' then 'ha comprado' end;
    elsif tg_table_name = 'responses' then
      v := case when new.response = 'quiero' and (tg_op = 'INSERT' or old.response <> 'quiero') and it.owner_id is distinct from who then 'quiere' end;
    else v := case when new.status = 'confirmado' and it.owner_id is distinct from who and (tg_op = 'INSERT' or old.status <> 'confirmado') then 'participa en la compra de' end;
    end if;
  elsif tg_table_name = 'lists' then
    s := new.name; i := new.icon;
    if tg_op = 'INSERT' then v := case when new.created_by is null then null else 'ha creado la lista' end;
    elsif new.deleted_at is not null and old.deleted_at is null then v := 'ha eliminado la lista';
    elsif new.archived_at is not null and old.archived_at is null then v := 'ha archivado la lista'; end if;
  elsif tg_table_name = 'entry_coverage' and tg_op = 'INSERT' then
    select name, icon into s, i from public.items where id = new.supply_id; v := 'comparte';
  elsif tg_table_name = 'polls' and tg_op = 'INSERT' then
    s := new.question; i := '🗳️'; v := 'pregunta';
  elsif tg_table_name = 'photos' and tg_op = 'INSERT' then
    s := coalesce(nullif(new.challenge,''), 'una foto'); i := '📸'; v := 'ha subido';
  elsif tg_table_name = 'receipts' and tg_op = 'INSERT' then
    s := coalesce(nullif(new.store,''), 'un ticket'); i := '🧾'; v := 'ha escaneado el ticket de';
  end if;
  if v is not null then
    insert into public.activity(event_id, member_id, verb, subject, icon) values (new.event_id, who, v, s, i);
  end if;
  return new;
end $$;
do $$ declare t text; begin
  foreach t in array array['responses','purchase_members','purchases'] loop
    execute format('create trigger log after insert or update on public.%I for each row execute function private.log_activity()', t);
  end loop;
end $$;

revoke all on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated, service_role;
revoke all on function public.plan_exists, public.new_recovery_code, public.recover_access, public.revoke_session, public.revoke_other_sessions,
  public.sign_out, public.claim_invite, public.rename_user, public.annotate_audit from public, anon;
grant execute on function public.new_recovery_code, public.recover_access, public.revoke_session, public.revoke_other_sessions,
  public.sign_out, public.claim_invite, public.rename_user, public.annotate_audit to authenticated;
grant execute on function public.plan_exists to anon, authenticated;

alter publication supabase_realtime add table public.responses, public.purchase_members, public.purchases;
