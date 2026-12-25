-- Registro abierto: se comparte un enlace y cada persona se apunta con apodo y contraseña.
-- Las plazas y los apodos sin repetir ya los impone el disparador «limits» de members.

-- Los planes que ya existían quedan cerrados; los nuevos nacen abiertos
alter table public.events add column open_signup boolean not null default false;
alter table public.events alter column open_signup set default true;

-- Solo se guarda la huella bcrypt, en un esquema que la API no expone
create table private.passwords (
  member_id uuid primary key references public.members(id) on delete cascade,
  hash text not null,
  updated_at timestamptz not null default now()
);
alter table private.passwords enable row level security;
revoke all on private.passwords from public, anon, authenticated;

create function private.weak_password(p text, p_name text) returns boolean
language sql immutable set search_path = '' as $$
  select char_length(coalesce(p, '')) < 6 or octet_length(coalesce(p, '')) > 72
    or private.username_norm(p) = any (array['123456','1234567','12345678','123456789','1234567890','000000','111111','654321','password','contrasena','qwerty','abc123','navidad','nochevieja','nochevieja2027'])
    or private.username_norm(p) = private.username_norm(p_name)
$$;

-- Poner contraseña sustituye al antiguo código de recuperación
create function private.save_password(m uuid, p text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into private.passwords(member_id, hash) values (m, extensions.crypt(p, extensions.gen_salt('bf', 10)))
  on conflict (member_id) do update set hash = excluded.hash, updated_at = now();
  update public.recovery_codes set revoked_at = now() where member_id = m and revoked_at is null;
end $$;
revoke all on function private.weak_password(text, text), private.save_password(uuid, text) from public, anon, authenticated;

create function public.join_info(p_event uuid default null) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('event_id', e.id, 'name', e.name, 'places',
    greatest(e.max_members - (select count(*) from public.members m where m.event_id = e.id and m.deleted_at is null), 0))
  from public.events e where e.open_signup and (p_event is null or e.id = p_event)
  order by e.created_at limit 1
$$;

create function public.register_member(p_event uuid, p_nickname text, p_password text, p_device text default '') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); m uuid := gen_random_uuid(); other text;
  nick text := btrim(left(btrim(regexp_replace(coalesce(p_nickname, ''), '\s+', ' ', 'g')), 40));
begin
  if u is null then raise exception 'Hay que entrar primero' using errcode = '42501'; end if;
  if not exists (select 1 from public.events where id = p_event and open_signup) then
    return jsonb_build_object('ok', false, 'error', 'Las inscripciones están cerradas. Habla con quien organiza.');
  end if;
  select x.display_name into other from public.participant_sessions s join public.members x on x.id = s.member_id
   where s.event_id = p_event and s.auth_user_id = u and s.revoked_at is null and s.expires_at > now() and x.deleted_at is null;
  if found then return jsonb_build_object('ok', false, 'error', format('Este dispositivo ya está dentro como %s.', other)); end if;
  if nick = '' then return jsonb_build_object('ok', false, 'error', 'Escribe tu nombre o apodo'); end if;
  if private.weak_password(p_password, nick) then
    return jsonb_build_object('ok', false, 'error', 'La contraseña necesita al menos 6 caracteres y no puede ser tu nombre ni algo como 123456.');
  end if;
  begin
    insert into public.members(id, event_id, display_name, role, claimed_at, last_seen_at) values (m, p_event, nick, 'member', now(), now());
  exception when insufficient_privilege then -- sin plazas o apodo repetido, con su explicación
    return jsonb_build_object('ok', false, 'error', sqlerrm);
  end;
  perform private.save_password(m, p_password);
  perform private.open_session(p_event, m, u, p_device);
  insert into public.activity(event_id, member_id, verb, subject, icon) values (p_event, m, 'ya está', 'dentro de la fiesta', '🎉');
  return jsonb_build_object('ok', true, 'event_id', p_event, 'member_id', m);
end $$;

create function public.set_password(p_event uuid, p_password text) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.my_member(p_event);
begin
  if me is null then raise exception 'Cambio no permitido' using errcode = '42501'; end if;
  if private.weak_password(p_password, (select display_name from public.members where id = me)) then
    raise exception 'La contraseña necesita al menos 6 caracteres y no puede ser tu nombre ni algo como 123456.' using errcode = '23514';
  end if;
  perform private.save_password(me, p_password);
end $$;

create function public.has_password(p_event uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.passwords where member_id = private.my_member(p_event))
$$;

-- p_code es la contraseña; se sigue admitiendo el código de recuperación de quien aún no la ha puesto
create or replace function public.recover_access(p_username text, p_code text, p_device text default '') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); name text := private.username_norm(p_username); m public.members; other text;
  fail constant text := 'El usuario o la contraseña no coinciden. Revisa que estén bien escritos o pide ayuda a quien organiza.';
begin
  if u is null then raise exception 'Hay que entrar primero' using errcode = '42501'; end if;
  delete from private.claim_attempts where at < now() - interval '1 day';
  if (select count(*) from private.claim_attempts where user_id = u and at > now() - interval '15 minutes') >= 8
     or (select count(*) from private.claim_attempts a join public.members x on x.id = a.member_id
         where x.username = name and x.deleted_at is null and a.at > now() - interval '15 minutes') >= 30 then
    return jsonb_build_object('ok', false, 'error', 'Demasiados intentos. Espera un cuarto de hora.');
  end if;
  select x.* into m from public.members x
   where x.username in (name, private.username_from(p_username)) and x.deleted_at is null and (
     exists (select 1 from private.passwords p where p.member_id = x.id and p.hash = extensions.crypt(p_code, p.hash))
     or exists (select 1 from public.recovery_codes c where c.member_id = x.id and c.revoked_at is null and c.code_hash = private.code_hash(p_code)))
   order by x.joined_at desc limit 1;
  if not found then
    insert into private.claim_attempts(user_id, member_id)
    values (u, (select x.id from public.members x where x.username = name and x.deleted_at is null order by x.joined_at desc limit 1));
    return jsonb_build_object('ok', false, 'error', fail);
  end if;
  select x.display_name into other from public.participant_sessions s join public.members x on x.id = s.member_id
   where s.event_id = m.event_id and s.auth_user_id = u and s.revoked_at is null and s.expires_at > now() and s.member_id <> m.id;
  if found then return jsonb_build_object('ok', false, 'error', format('Este dispositivo ya está dentro como %s. Cierra sesión primero.', other)); end if;
  perform private.open_session(m.event_id, m.id, u, p_device);
  update public.recovery_codes set last_used_at = now() where member_id = m.id and code_hash = private.code_hash(p_code);
  return jsonb_build_object('ok', true, 'event_id', m.event_id, 'member_id', m.id);
end $$;

-- Revocar el acceso anula también la contraseña: la persona vuelve con una invitación nueva
create or replace function public.reset_member(p_member uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare m public.members;
begin
  select * into m from public.members where id = p_member;
  if not found or not private.is_owner(m.event_id) or m.role = 'owner' then raise exception 'Cambio no permitido' using errcode = '42501'; end if;
  update public.invitations set revoked_at = now() where member_id = m.id and revoked_at is null;
  update public.participant_sessions set revoked_at = now() where member_id = m.id and revoked_at is null;
  update public.recovery_codes set revoked_at = now() where member_id = m.id and revoked_at is null;
  delete from private.passwords where member_id = m.id;
  perform set_config('nochevieja.join', 'on', true);
  update public.members set claimed_at = null, last_seen_at = null where id = m.id;
  perform set_config('nochevieja.join', 'off', true);
end $$;

revoke all on function public.join_info, public.register_member, public.set_password, public.has_password from public, anon;
grant execute on function public.register_member, public.set_password, public.has_password to authenticated;
grant execute on function public.join_info to anon, authenticated;
