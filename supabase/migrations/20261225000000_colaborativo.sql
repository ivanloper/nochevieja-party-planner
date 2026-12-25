-- Nochevieja · organización colaborativa: identidad individual, propiedad de cada aportación,
-- compra común, cobertura, votaciones y auditoría. Todo se comprueba aquí, no en la app.

-- ───────────── Ya no hay cuentas de correo ─────────────
-- La lista de invitados por correo queda sin efecto. El gancho se deja inofensivo por si estaba activado en el panel.
create or replace function public.before_user_created(event jsonb) returns jsonb
language sql immutable set search_path = '' as $$ select '{}'::jsonb $$;
drop function private.allowed_email(text);
drop table public.allowed_emails;

-- ───────────── Participantes ─────────────
alter table public.members alter column user_id drop not null;
alter table public.members drop constraint members_user_id_fkey;
alter table public.members add constraint members_user_id_fkey foreign key (user_id) references auth.users(id) on delete set null;
alter table public.members add column claimed_at timestamptz, add column last_seen_at timestamptz;
update public.members set claimed_at = joined_at where user_id is not null;
alter table public.events
  add column max_members smallint not null default 20 check (max_members between 1 and 60),
  add column trash_days smallint not null default 30 check (trash_days between 1 and 365);

create or replace function private.limit_members() returns trigger
language plpgsql security definer set search_path = '' as $$
declare cap int;
begin
  if new.deleted_at is not null or (tg_op = 'UPDATE' and old.deleted_at is null and new.display_name is not distinct from old.display_name) then return new; end if;
  -- Bloquea el plan para que dos altas a la vez no pasen del máximo
  select max_members into cap from public.events where id = new.event_id for no key update;
  if (tg_op = 'INSERT' or old.deleted_at is not null)
     and (select count(*) from public.members where event_id = new.event_id and deleted_at is null and id <> new.id) >= cap then
    raise exception 'Ya sois %: no caben más personas en este plan', cap using errcode = '42501';
  end if;
  if exists (select 1 from public.members where event_id = new.event_id and deleted_at is null and id <> new.id
             and private.name_key(display_name) = private.name_key(new.display_name)) then
    raise exception 'Ese apodo ya lo tiene otra persona. Elige otro' using errcode = '42501';
  end if;
  return new;
end $$;
drop trigger limits on public.members;
create trigger limits before insert or update of deleted_at, display_name on public.members
  for each row execute function private.limit_members();

create or replace function private.guard_member() returns trigger
language plpgsql security definer set search_path = '' as $$
declare admin boolean := private.is_owner(old.event_id);
begin
  if auth.uid() is null then return new; end if; -- desde el panel o al borrarse una sesión
  if new.role is distinct from old.role or new.user_id is distinct from old.user_id or new.joined_at is distinct from old.joined_at
     or new.claimed_at is distinct from old.claimed_at then
    raise exception 'Cambio no permitido' using errcode = '42501';
  end if;
  if new.display_name is distinct from old.display_name and not admin then
    raise exception 'El apodo solo lo puede cambiar quien organiza' using errcode = '42501';
  end if;
  if new.deleted_at is distinct from old.deleted_at then
    if old.role = 'owner' then raise exception 'La persona propietaria no puede salir del plan' using errcode = '42501'; end if;
    if not admin then raise exception 'Cambio no permitido' using errcode = '42501'; end if;
  end if;
  return new;
end $$;

grant insert on public.members to authenticated;
create policy crear on public.members for insert to authenticated
  with check (private.is_owner(event_id) and user_id is null and role = 'member' and claimed_at is null);

drop policy editar on public.events;
create policy editar on public.events for update to authenticated using (private.is_owner(id)) with check (private.is_owner(id));
drop policy crear on public.accommodation;
drop policy editar on public.accommodation;
create policy crear on public.accommodation for insert to authenticated with check (private.is_owner(event_id));
create policy editar on public.accommodation for update to authenticated using (private.is_owner(event_id)) with check (private.is_owner(event_id));

create or replace function public.create_event(p_event jsonb, p_member jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); e uuid := (p_event->>'id')::uuid;
begin
  if u is null then raise exception 'Hay que entrar primero' using errcode = '42501'; end if;
  if exists (select 1 from public.events where id = e) then
    if private.is_owner(e) then return; end if;  -- reintento tras un corte de red
    raise exception 'Evento no disponible' using errcode = '42501';
  end if;
  if (select count(*) from public.events where created_by = u) >= 10 then
    raise exception 'Has llegado al máximo de planes' using errcode = '54000';
  end if;
  insert into public.events(id, name, guest_count, budget, grape_reserve, created_by)
  values (e, p_event->>'name', (p_event->>'guest_count')::int, (p_event->>'budget')::numeric, coalesce((p_event->>'grape_reserve')::int, 12), u)
  on conflict (id) do nothing;
  if not found then -- otro envío del mismo alta ha llegado antes
    if private.is_owner(e) then return; end if;
    raise exception 'Evento no disponible' using errcode = '42501';
  end if;
  insert into public.members(id, event_id, user_id, display_name, avatar, diet, allergies, role, claimed_at, last_seen_at)
  values ((p_member->>'id')::uuid, e, u, p_member->>'display_name', coalesce(p_member->>'avatar','🎅'),
          coalesce(p_member->>'diet','omnivoro'), coalesce(p_member->>'allergies',''), 'owner', now(), now());
end $$;

-- ───────────── Invitaciones individuales de un solo uso ─────────────
drop function public.join_event(text, jsonb);
drop function public.create_invitation(uuid);
drop function public.peek_invitation(text);
delete from public.invitations; -- los enlaces compartidos antiguos dejan de valer
alter table public.invitations drop column uses;
alter table public.invitations
  add column member_id uuid not null,
  add column used_at timestamptz,
  add column used_by uuid references auth.users(id) on delete set null,
  add foreign key (member_id, event_id) references public.members(id, event_id) on delete cascade;
create index on public.invitations (member_id, event_id);
create index on public.invitations (used_by);
revoke all on public.invitations from authenticated;
grant select (id, event_id, member_id, created_at, expires_at, revoked_at, used_at) on public.invitations to authenticated;

create table private.claim_attempts (user_id uuid not null, at timestamptz not null default now());
create index on private.claim_attempts (user_id, at);

-- Se compara sin guiones ni espacios, y confundir O/0 o I/L/1 no importa
create function private.code_hash(c text) returns bytea
language sql immutable set search_path = '' as $$
  select sha256(convert_to(regexp_replace(translate(upper(coalesce(c, '')), 'OIL', '011'), '[^0-9A-Z]', '', 'g'), 'UTF8'))
$$;

/* Quien organiza puede invitar a cualquiera. Cada persona puede generar su propio código para recuperar
   el acceso o pasar a otro móvil. Un código vale una sola vez y uno nuevo anula los anteriores sin usar. */
create function public.invite_member(p_member uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare m public.members; admin boolean; b bytea := extensions.gen_random_bytes(12); c text := '';
  abc constant text := '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
begin
  select * into m from public.members where id = p_member and deleted_at is null;
  if not found then raise exception 'Esa persona no está en el plan' using errcode = '42501'; end if;
  admin := private.is_owner(m.event_id);
  if not admin and m.user_id is distinct from auth.uid() then raise exception 'Solo quien organiza puede invitar a otras personas' using errcode = '42501'; end if;
  for i in 0..11 loop
    c := c || substr(abc, get_byte(b, i) % 32 + 1, 1) || case when i in (3, 7) then '-' else '' end;
  end loop;
  update public.invitations set revoked_at = now() where member_id = m.id and used_at is null and revoked_at is null;
  insert into public.invitations(event_id, member_id, token_hash, created_by, expires_at)
  values (m.event_id, m.id, private.code_hash(c), auth.uid(), now() + interval '30 days');
  return c;
end $$;

create function public.peek_invite(p_code text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('event', e.name, 'name', m.display_name, 'avatar', case when m.avatar like '%/%' then '🎅' else m.avatar end)
  from public.invitations i join public.events e on e.id = i.event_id join public.members m on m.id = i.member_id
  where i.token_hash = private.code_hash(p_code) and i.revoked_at is null and i.used_at is null and i.expires_at > now() and m.deleted_at is null
$$;

-- Devuelve el error como dato (sin excepción) para que los intentos fallidos queden contados
create function public.claim_invite(p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); h bytea := private.code_hash(p_code); inv public.invitations; m public.members; other text;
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
  select display_name into other from public.members where event_id = inv.event_id and user_id = u and id <> m.id;
  if found then return jsonb_build_object('ok', false, 'error', format('Este móvil ya está dentro como %s. Cierra sesión para usar otra invitación.', other)); end if;
  perform set_config('nochevieja.join', 'on', true);
  update public.members set user_id = u, claimed_at = coalesce(claimed_at, now()), last_seen_at = now() where id = m.id;
  perform set_config('nochevieja.join', 'off', true);
  update public.invitations set used_at = now(), used_by = u where id = inv.id;
  if m.claimed_at is null then
    insert into public.activity(event_id, member_id, verb, subject, icon) values (inv.event_id, m.id, 'ya está', 'dentro de la fiesta', '🎉');
  end if;
  return jsonb_build_object('ok', true, 'event_id', inv.event_id, 'member_id', m.id);
end $$;

-- Revocar acceso: la plaza y sus aportaciones se conservan, pero hace falta una invitación nueva
create function public.reset_member(p_member uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare m public.members;
begin
  select * into m from public.members where id = p_member;
  if not found or not private.is_owner(m.event_id) or m.role = 'owner' then raise exception 'Cambio no permitido' using errcode = '42501'; end if;
  update public.invitations set revoked_at = now() where member_id = m.id and revoked_at is null;
  perform set_config('nochevieja.join', 'on', true);
  update public.members set user_id = null, claimed_at = null, last_seen_at = null where id = m.id;
  perform set_config('nochevieja.join', 'off', true);
end $$;

create function public.seen(p_event uuid) returns void
language sql security definer set search_path = '' as $$
  update public.members set last_seen_at = now() where event_id = p_event and user_id = auth.uid() and deleted_at is null
    and (last_seen_at is null or last_seen_at < now() - interval '2 minutes')
$$;

revoke all on function public.invite_member, public.peek_invite, public.claim_invite, public.reset_member, public.seen from public, anon;
grant execute on function public.invite_member, public.claim_invite, public.reset_member, public.seen to authenticated;
grant execute on function public.peek_invite to anon, authenticated;

-- ───────────── Aportaciones ─────────────
alter table public.items
  add column entry_type text not null default 'common' check (entry_type in ('want','bring','common','task')),
  add column owner_id uuid,
  add column brand text not null default '' check (char_length(brand) <= 60),
  add column brand_alternatives text not null default '' check (char_length(brand_alternatives) <= 200),
  add column shareable boolean not null default false,
  add column visibility text not null default 'grupo' check (visibility in ('grupo','privado')),
  add column status text not null default 'pendiente',
  add column bought_quantity numeric(10,3) not null default 0 check (bought_quantity >= 0),
  add column location text not null default '' check (char_length(location) <= 80),
  add column bought_brand text not null default '' check (char_length(bought_brand) <= 60),
  add column price_estimate numeric(10,2) check (price_estimate >= 0),
  add column paid_by uuid,
  add column deleted_by uuid,
  add column version int not null default 1;
update public.items set owner_id = created_by, status = case when completed then 'comprado' else 'pendiente' end;
alter table public.items
  add unique (id, event_id),
  add foreign key (owner_id, event_id) references public.members(id, event_id),
  add foreign key (paid_by, event_id) references public.members(id, event_id),
  add foreign key (deleted_by, event_id) references public.members(id, event_id),
  add constraint items_dueno check (entry_type in ('common','task') or owner_id is not null),
  add constraint items_compartir check (not shareable or (entry_type = 'bring' and visibility = 'grupo')),
  add constraint items_estado check (case entry_type
    when 'bring' then status in ('llevare','confirmado','preparado','llevado','disponible')
    when 'task' then status in ('pendiente','hecho')
    else status in ('pendiente','asignado','en_compra','comprado','recibido','no_disponible','cancelado') end);
create index on public.items (owner_id, event_id);
create index on public.items (paid_by, event_id);
create index on public.items (deleted_by, event_id);

create table public.entry_coverage (
  id uuid primary key,
  event_id uuid not null references public.events(id) on delete cascade,
  want_id uuid not null,
  supply_id uuid not null,
  quantity numeric(10,3) not null check (quantity > 0),
  confirmed_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  foreign key (want_id, event_id) references public.items(id, event_id) on delete cascade,
  foreign key (supply_id, event_id) references public.items(id, event_id) on delete cascade,
  foreign key (confirmed_by, event_id) references public.members(id, event_id)
);
create unique index on public.entry_coverage (want_id, supply_id) where deleted_at is null;
create index on public.entry_coverage (event_id);
create index on public.entry_coverage (supply_id, event_id);
create index on public.entry_coverage (confirmed_by, event_id);

create table public.entry_audit (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  entry_id uuid not null,
  actor_id uuid,
  action text not null,
  subject text not null,
  previous jsonb not null default '{}',
  changes jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index on public.entry_audit (event_id, created_at desc);

create function private.unit_key(u text) returns text
language sql immutable set search_path = '' as $$
  select case when x in ('', 'u', 'ud', 'uds', 'unidad', 'unidades') then 'ud' when x in ('kilo', 'kilos', 'kgs') then 'kg'
    when x in ('litro', 'litros') then 'l' when x in ('gramo', 'gramos', 'gr') then 'g' else regexp_replace(x, 's$', '') end
  from (select rtrim(lower(btrim(coalesce(u, ''))), '.') x) t
$$;

create function private.guard_item() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  app boolean := auth.uid() is not null;
  me uuid := private.my_member(new.event_id);
  admin boolean := private.is_owner(new.event_id);
  mine boolean;
  covered numeric;
  -- Lo único que puede tocar quien no es dueño: la compra
  shopping constant text[] := array['assigned_to','status','completed','completed_by','completed_at','bought_quantity','bought_brand','price','paid_by','receipt_id','sort_order','updated_at','version','deleted_by'];
begin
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
        if new.entry_type in ('want','bring') then new.owner_id := coalesce(new.owner_id, me); end if;
        if new.created_by is not null then new.created_by := me; end if;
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
      if old.assigned_to is not null and old.assigned_to <> me and (new.status, new.completed, new.bought_quantity, new.price, new.paid_by, new.receipt_id)
         is distinct from (old.status, old.completed, old.bought_quantity, old.price, old.paid_by, old.receipt_id) then
        raise exception 'Se encarga otra persona' using errcode = '42501';
      end if;
      if new.status = 'cancelado' and old.status <> 'cancelado' then raise exception 'Solo puede cancelarlo quien lo ha pedido' using errcode = '42501'; end if;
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
    if tg_op = 'INSERT' and new.completed and new.status in ('pendiente','asignado') then new.status := 'comprado';
    elsif tg_op = 'UPDATE' and new.completed is distinct from old.completed and new.status is not distinct from old.status then
      new.status := case when new.completed then 'comprado' else 'pendiente' end;
    end if;
    if new.status = 'pendiente' and new.assigned_to is not null then new.status := 'asignado'; end if;
    if new.status = 'asignado' and new.assigned_to is null then new.status := 'pendiente'; end if;
    if new.status in ('comprado','recibido') then
      select coalesce(sum(quantity), 0) into covered from public.entry_coverage where want_id = new.id and deleted_at is null;
      if (tg_op = 'INSERT' and new.bought_quantity = 0)
         or (tg_op = 'UPDATE' and old.status not in ('comprado','recibido') and new.bought_quantity is not distinct from old.bought_quantity) then
        new.bought_quantity := greatest(new.quantity - covered, 0);
      end if;
      -- Comprado a medias no es comprado
      if new.bought_quantity + covered < new.quantity then new.status := 'en_compra'; end if;
      if app and not admin and new.assigned_to is null then new.assigned_to := me; end if;
    elsif tg_op = 'UPDATE' and old.status in ('comprado','recibido') and new.status in ('pendiente','asignado')
          and new.bought_quantity is not distinct from old.bought_quantity then
      new.bought_quantity := 0;
    end if;
    new.completed := new.status in ('comprado','recibido');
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
      insert into public.entry_audit(event_id, entry_id, actor_id, action, subject, previous, changes)
      select old.event_id, old.id, me,
        case when new.deleted_at is distinct from old.deleted_at then case when new.deleted_at is null then 'recuperado' else 'eliminado' end else 'modificado' end,
        old.name, coalesce(jsonb_object_agg(k, to_jsonb(old)->k), '{}'), coalesce(jsonb_object_agg(k, to_jsonb(new)->k), '{}')
      from jsonb_object_keys(to_jsonb(new)) k
      where to_jsonb(new)->k is distinct from to_jsonb(old)->k and k not in ('updated_at','version','sort_order')
      having count(*) > 0;
    end if;
  end if;
  return new;
end $$;
create trigger entry before insert or update on public.items for each row execute function private.guard_item();

-- Si lo que cubría deja de valer, la cobertura se retira y hay que volver a confirmarla
create function private.drop_coverage() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.entry_coverage c set deleted_at = now() where c.deleted_at is null and (
    (c.supply_id = new.id and (new.deleted_at is not null or not new.shareable or private.unit_key(new.unit) <> private.unit_key(old.unit)
      or new.quantity < (select sum(quantity) from public.entry_coverage x where x.supply_id = new.id and x.deleted_at is null)))
    or (c.want_id = new.id and (new.deleted_at is not null or new.status = 'cancelado' or private.unit_key(new.unit) <> private.unit_key(old.unit)
      or new.quantity - new.bought_quantity * (case when new.status in ('comprado','recibido') then 0 else 1 end)
         < (select sum(quantity) from public.entry_coverage x where x.want_id = new.id and x.deleted_at is null))));
  return new;
end $$;
create trigger uncover after update on public.items
  for each row execute function private.drop_coverage();

create function private.guard_coverage() returns trigger
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.my_member(new.event_id); admin boolean := private.is_owner(new.event_id);
  s public.items; w public.items;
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
  if w.entry_type not in ('want','common') or w.deleted_at is not null or w.status = 'cancelado' then
    raise exception 'Esa petición ya no está activa' using errcode = '42501';
  end if;
  if private.unit_key(s.unit) <> private.unit_key(w.unit) then raise exception 'Las unidades no coinciden' using errcode = '42501'; end if;
  -- Marcarlo como compartible es el permiso de quien lo lleva: puede reservarlo quien lo necesita
  if auth.uid() is not null and not admin and s.owner_id is distinct from me and w.owner_id is distinct from me then
    raise exception 'Solo puede confirmarlo quien lo lleva o quien lo ha pedido' using errcode = '42501';
  end if;
  if new.quantity + coalesce((select sum(quantity) from public.entry_coverage where supply_id = s.id and deleted_at is null and id <> new.id), 0) > s.quantity then
    raise exception 'No queda suficiente de esa aportación' using errcode = '42501';
  end if;
  if new.quantity + coalesce((select sum(quantity) from public.entry_coverage where want_id = w.id and deleted_at is null and id <> new.id), 0)
     > greatest(w.quantity - w.bought_quantity, 0) then
    raise exception 'Es más de lo que hace falta' using errcode = '42501';
  end if;
  new.confirmed_by := coalesce(me, new.confirmed_by);
  return new;
end $$;
create trigger guard before insert or update on public.entry_coverage for each row execute function private.guard_coverage();
create trigger touch before insert or update on public.entry_coverage for each row execute function private.touch();

alter table public.entry_coverage enable row level security;
alter table public.entry_audit enable row level security;
revoke all on public.entry_coverage, public.entry_audit from anon, authenticated;
grant all on public.entry_coverage, public.entry_audit to service_role;
grant select, insert, update on public.entry_coverage to authenticated;
create policy leer on public.entry_coverage for select to authenticated using (private.is_member(event_id));
create policy crear on public.entry_coverage for insert to authenticated with check (private.is_member(event_id));
create policy editar on public.entry_coverage for update to authenticated using (private.is_member(event_id)) with check (private.is_member(event_id));
grant select on public.entry_audit to authenticated;
create policy leer on public.entry_audit for select to authenticated using (
  private.is_owner(event_id) or exists (select 1 from public.items i where i.id = entry_id and i.owner_id = private.my_member(entry_audit.event_id)));

-- Lo privado solo lo ve quien lo ha puesto
drop policy leer on public.items;
drop policy editar on public.items;
create policy leer on public.items for select to authenticated
  using (private.is_member(event_id) and (visibility = 'grupo' or owner_id = private.my_member(event_id)));
create policy editar on public.items for update to authenticated
  using (private.is_member(event_id) and (visibility = 'grupo' or owner_id = private.my_member(event_id)))
  with check (private.is_member(event_id) and (visibility = 'grupo' or owner_id = private.my_member(event_id) or private.is_owner(event_id)));

-- ───────────── Listas y demás: cada cosa la cambia quien la creó (o quien organiza) ─────────────
create function private.guard_creator() returns trigger
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.my_member(new.event_id); admin boolean := private.is_owner(new.event_id);
begin
  if auth.uid() is null then return new; end if;
  if tg_op = 'INSERT' then
    if not admin then
      if new.created_by is not null and new.created_by is distinct from me then raise exception 'Solo puedes crear cosas a tu nombre' using errcode = '42501'; end if;
      new.created_by := me;
    end if;
    return new;
  end if;
  if new.created_by is distinct from old.created_by then raise exception 'Cambio no permitido' using errcode = '42501'; end if;
  if not admin and old.created_by is distinct from me then raise exception 'Solo puede cambiarlo quien lo creó' using errcode = '42501'; end if;
  if tg_table_name = 'lists' then
    if to_jsonb(new)->>'deleted_at' is not null and to_jsonb(old)->>'deleted_at' is null and exists (
      select 1 from public.items where list_id = old.id and deleted_at is null and owner_id is not null and owner_id is distinct from me) then
      raise exception 'La lista tiene cosas de otras personas: archívala en vez de eliminarla' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;
create trigger creator before insert or update on public.lists for each row execute function private.guard_creator();
create trigger creator before insert or update on public.receipts for each row execute function private.guard_creator();
create trigger creator before insert or update on public.recipes for each row execute function private.guard_creator();
create trigger creator before insert or update on public.photos for each row execute function private.guard_creator();

create function private.guard_compliment() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and not private.is_owner(old.event_id) and old.from_member is distinct from private.my_member(old.event_id)
     and (to_jsonb(new) - array['deleted_at','updated_at']) is distinct from (to_jsonb(old) - array['deleted_at','updated_at']) then
    raise exception 'Cambio no permitido' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger creator before update on public.compliments for each row execute function private.guard_compliment();

-- ───────────── Votaciones ─────────────
create table public.polls (
  id uuid primary key,
  event_id uuid not null references public.events(id) on delete cascade,
  question text not null check (char_length(question) between 1 and 160),
  options jsonb not null check (jsonb_typeof(options) = 'array' and jsonb_array_length(options) between 2 and 8 and pg_column_size(options) < 2000),
  closed boolean not null default false,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (id, event_id),
  foreign key (created_by, event_id) references public.members(id, event_id)
);
create index on public.polls (event_id);
create index on public.polls (created_by, event_id);
create table public.poll_votes (
  id uuid primary key,
  event_id uuid not null references public.events(id) on delete cascade,
  poll_id uuid not null,
  member_id uuid not null,
  choice smallint not null check (choice between 0 and 7),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (poll_id, member_id),
  foreign key (poll_id, event_id) references public.polls(id, event_id) on delete cascade,
  foreign key (member_id, event_id) references public.members(id, event_id)
);
create index on public.poll_votes (event_id);
create index on public.poll_votes (member_id, event_id);
create function private.guard_vote() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.polls where id = new.poll_id and not closed and deleted_at is null and new.choice < jsonb_array_length(options)) then
    raise exception 'Esta votación ya está cerrada' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger guard before insert or update on public.poll_votes for each row execute function private.guard_vote();
create trigger touch before insert or update on public.polls for each row execute function private.touch();
create trigger touch before insert or update on public.poll_votes for each row execute function private.touch();
create trigger creator before insert or update on public.polls for each row execute function private.guard_creator();
alter table public.polls enable row level security;
alter table public.poll_votes enable row level security;
revoke all on public.polls, public.poll_votes from anon, authenticated;
grant all on public.polls, public.poll_votes to service_role;
grant select, insert, update on public.polls, public.poll_votes to authenticated;
create policy leer on public.polls for select to authenticated using (private.is_member(event_id));
create policy crear on public.polls for insert to authenticated with check (private.is_member(event_id));
create policy editar on public.polls for update to authenticated using (private.is_member(event_id)) with check (private.is_member(event_id));
create policy leer on public.poll_votes for select to authenticated using (private.is_member(event_id));
create policy crear on public.poll_votes for insert to authenticated with check (member_id = private.my_member(event_id));
create policy editar on public.poll_votes for update to authenticated
  using (member_id = private.my_member(event_id)) with check (member_id = private.my_member(event_id));

-- ───────────── Actividad ─────────────
create or replace function private.log_activity() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v text; s text; i text; who uuid := private.my_member(new.event_id);
begin
  if who is null then return new; end if;
  if tg_table_name = 'items' then
    if new.visibility = 'privado' then return new; end if; -- lo privado no se anuncia
    s := trim(new.name || ' ' || new.brand); i := new.icon;
    if tg_op = 'INSERT' then
      -- Lo que trae el plan de serie no lo ha añadido nadie: no se anuncia
      v := case when new.created_by is null then null when new.completed and new.entry_type = 'common' then 'ha comprado'
        when new.entry_type = 'want' then 'quiere' when new.entry_type = 'bring' then 'lleva'
        when new.entry_type = 'task' then 'ha apuntado la tarea' else 'propone comprar' end;
    elsif new.deleted_at is not null and old.deleted_at is null then v := 'ha quitado';
    elsif new.completed and not old.completed then v := case new.entry_type when 'bring' then 'ya ha traído' when 'task' then 'ha hecho' else 'ha comprado' end;
    elsif old.completed and not new.completed then v := 'ha vuelto a dejar pendiente';
    elsif new.status = 'confirmado' and old.status <> 'confirmado' then v := 'confirma que lleva';
    elsif new.assigned_to is distinct from old.assigned_to and new.assigned_to = who then v := 'se encarga de';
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
create trigger log after insert on public.entry_coverage for each row execute function private.log_activity();
create trigger log after insert on public.polls for each row execute function private.log_activity();

revoke all on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated, service_role;

alter publication supabase_realtime add table public.entry_coverage, public.polls, public.poll_votes;
