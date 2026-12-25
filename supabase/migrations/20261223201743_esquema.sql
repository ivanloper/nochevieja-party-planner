-- Nochevieja · esquema, permisos (RLS), invitaciones, actividad y fotos
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated, service_role;

-- ───────────── Tablas ─────────────
create table public.events (
  id uuid primary key,
  name text not null check (char_length(name) between 1 and 80),
  event_date timestamptz not null default ((date_trunc('year', now() at time zone 'Europe/Madrid') + interval '1 year') at time zone 'Europe/Madrid'),
  timezone text not null default 'Europe/Madrid' check (char_length(timezone) <= 60),
  accommodation_id uuid,
  guest_count int check (guest_count between 1 and 200),
  budget numeric(10,2) check (budget >= 0),
  grape_reserve int not null default 12 check (grape_reserve between 0 and 1000),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.members (
  id uuid primary key,
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 40),
  avatar text not null default '🎅' check (char_length(avatar) <= 200),
  diet text not null default 'omnivoro' check (diet in ('omnivoro','vegetariano')),
  allergies text not null default '' check (char_length(allergies) <= 300),
  role text not null default 'member' check (role in ('owner','member')),
  joined_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (event_id, user_id),
  unique (id, event_id)
);
create index on public.members (user_id);

create table public.accommodation (
  id uuid primary key,
  event_id uuid not null references public.events(id) on delete cascade,
  name text not null check (char_length(name) <= 160),
  address text not null default '' check (char_length(address) <= 300),
  phone text not null default '' check (char_length(phone) <= 40),
  checkin_at timestamptz,
  checkout_at timestamptz,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (id, event_id)
);
create index on public.accommodation (event_id);
alter table public.events add foreign key (accommodation_id) references public.accommodation(id) on delete set null;
create index on public.events (accommodation_id);
create index on public.events (created_by);

create table public.lists (
  id uuid primary key,
  event_id uuid not null references public.events(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  description text not null default '' check (char_length(description) <= 500),
  category text not null default 'otros' check (char_length(category) <= 30),
  icon text not null default '📝' check (char_length(icon) <= 20),
  created_by uuid,
  sort_order double precision not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (id, event_id),
  foreign key (created_by, event_id) references public.members(id, event_id)
);
create index on public.lists (event_id);
create index on public.lists (created_by, event_id);

create table public.receipts (
  id uuid primary key,
  event_id uuid not null references public.events(id) on delete cascade,
  store text not null default '' check (char_length(store) <= 80),
  purchased_at date,
  total numeric(10,2) check (total >= 0),
  image_path text check (char_length(image_path) <= 200),
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (id, event_id),
  foreign key (created_by, event_id) references public.members(id, event_id)
);
create index on public.receipts (event_id);
create index on public.receipts (created_by, event_id);

create table public.items (
  id uuid primary key,
  event_id uuid not null references public.events(id) on delete cascade,
  list_id uuid not null,
  name text not null check (char_length(name) between 1 and 120),
  category text not null default 'otros' check (char_length(category) <= 30),
  icon text not null default '🛒' check (char_length(icon) <= 20),
  quantity numeric(10,3) not null default 1 check (quantity >= 0),
  unit text not null default '' check (char_length(unit) <= 20),
  notes text not null default '' check (char_length(notes) <= 1000),
  assigned_to uuid,
  completed boolean not null default false,
  completed_by uuid,
  completed_at timestamptz,
  priority text not null default 'normal' check (priority in ('normal','alta')),
  price numeric(10,2) check (price >= 0),
  receipt_id uuid,
  sort_order double precision not null default 0,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  foreign key (list_id, event_id) references public.lists(id, event_id) on delete cascade,
  foreign key (receipt_id, event_id) references public.receipts(id, event_id),
  foreign key (assigned_to, event_id) references public.members(id, event_id),
  foreign key (completed_by, event_id) references public.members(id, event_id),
  foreign key (created_by, event_id) references public.members(id, event_id)
);
create index on public.items (event_id);
create index on public.items (list_id, event_id);
create index on public.items (receipt_id, event_id);
create index on public.items (assigned_to, event_id);
create index on public.items (completed_by, event_id);
create index on public.items (created_by, event_id);

-- Recetas propias del grupo (las recetas base viajan dentro de la app para funcionar sin conexión)
create table public.recipes (
  id uuid primary key,
  event_id uuid not null references public.events(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 100),
  description text not null default '' check (char_length(description) <= 600),
  course text not null default 'principal' check (course in ('entrante','principal','postre')),
  diet text not null default 'omnivoro' check (diet in ('omnivoro','vegetariano')),
  preparation_time int not null default 15 check (preparation_time between 1 and 600),
  difficulty text not null default 'Fácil' check (char_length(difficulty) <= 20),
  servings int not null default 4 check (servings between 1 and 100),
  ingredients jsonb not null default '[]' check (jsonb_typeof(ingredients) = 'array' and pg_column_size(ingredients) < 20000),
  instructions jsonb not null default '[]' check (jsonb_typeof(instructions) = 'array' and pg_column_size(instructions) < 40000),
  allergens jsonb not null default '[]' check (jsonb_typeof(allergens) = 'array' and pg_column_size(allergens) < 2000),
  image text check (char_length(image) <= 200),
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  foreign key (created_by, event_id) references public.members(id, event_id)
);
create index on public.recipes (event_id);
create index on public.recipes (created_by, event_id);

create table public.menu_dishes (
  id uuid primary key,
  event_id uuid not null references public.events(id) on delete cascade,
  recipe_key text not null check (char_length(recipe_key) <= 60),
  course text not null check (course in ('entrante','principal','postre')),
  diet text not null check (diet in ('omnivoro','vegetariano')),
  servings int not null default 4 check (servings between 1 and 200),
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  foreign key (created_by, event_id) references public.members(id, event_id)
);
create index on public.menu_dishes (event_id);
create index on public.menu_dishes (created_by, event_id);

create table public.timeline (
  id uuid primary key,
  event_id uuid not null references public.events(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  icon text not null default '✨' check (char_length(icon) <= 20),
  notes text not null default '' check (char_length(notes) <= 500),
  starts_at timestamptz not null,
  done boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index on public.timeline (event_id);

create table public.photos (
  id uuid primary key,
  event_id uuid not null references public.events(id) on delete cascade,
  path text not null check (char_length(path) <= 200),
  caption text not null default '' check (char_length(caption) <= 200),
  challenge text not null default '' check (char_length(challenge) <= 200),
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  foreign key (created_by, event_id) references public.members(id, event_id)
);
create index on public.photos (event_id);
create index on public.photos (created_by, event_id);

-- Mensajes bonitos. Si es anónimo, no se guarda quién lo escribió.
create table public.compliments (
  id uuid primary key,
  event_id uuid not null references public.events(id) on delete cascade,
  to_member uuid not null,
  from_member uuid,
  message text not null check (char_length(message) between 1 and 400),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  foreign key (to_member, event_id) references public.members(id, event_id),
  foreign key (from_member, event_id) references public.members(id, event_id)
);
create index on public.compliments (event_id);
create index on public.compliments (to_member, event_id);
create index on public.compliments (from_member, event_id);

create table public.game_players (
  id uuid primary key,
  event_id uuid not null references public.events(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  avatar text not null default '🎅' check (char_length(avatar) <= 200),
  sort_order double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index on public.game_players (event_id);

create table public.game_rolls (
  id uuid primary key,
  event_id uuid not null references public.events(id) on delete cascade,
  player_name text not null check (char_length(player_name) <= 40),
  mode text not null check (char_length(mode) <= 30),
  dice int not null check (dice between 1 and 6),
  player_number int not null check (player_number between 1 and 200),
  challenge text not null check (char_length(challenge) <= 400),
  result text not null default 'pendiente' check (result in ('pendiente','hecho','pasa')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index on public.game_rolls (event_id);

create table public.favorites (
  id uuid primary key,
  event_id uuid not null references public.events(id) on delete cascade,
  member_id uuid not null,
  kind text not null check (char_length(kind) <= 20),
  ref text not null check (char_length(ref) <= 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  foreign key (member_id, event_id) references public.members(id, event_id)
);
create index on public.favorites (event_id);
create index on public.favorites (member_id, event_id);

create table public.activity (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  member_id uuid,
  verb text not null,
  subject text not null,
  icon text not null default '✨',
  created_at timestamptz not null default now()
);
create index on public.activity (event_id, created_at desc);

create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  token_hash bytea not null unique,
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '30 days'),
  revoked_at timestamptz,
  uses int not null default 0
);
create index on public.invitations (event_id);
create index on public.invitations (created_by);

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  endpoint text not null unique check (endpoint like 'https://%' and char_length(endpoint) <= 1000),
  p256dh text not null check (char_length(p256dh) <= 200),
  auth text not null check (char_length(auth) <= 100),
  created_at timestamptz not null default now()
);
create index on public.push_subscriptions (user_id);

-- Claves del servicio de avisos: solo las lee la función del servidor.
create table public.push_config (
  id boolean primary key default true check (id),
  vapid_public text,
  vapid_private text,
  function_url text,
  cron_secret text not null default encode(extensions.gen_random_bytes(32), 'hex')
);
insert into public.push_config default values;

-- ───────────── Funciones de permiso ─────────────
create function private.is_member(e uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.members m
    where m.event_id = e and m.user_id = (select auth.uid()) and m.deleted_at is null)
$$;
create function private.is_owner(e uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.members m
    where m.event_id = e and m.user_id = (select auth.uid()) and m.role = 'owner' and m.deleted_at is null)
$$;
create function private.my_member(e uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select m.id from public.members m
  where m.event_id = e and m.user_id = (select auth.uid()) and m.deleted_at is null
$$;
create function private.safe_uuid(t text) returns uuid
language plpgsql immutable set search_path = '' as $$
begin return t::uuid; exception when others then return null; end $$;
revoke all on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated, service_role;

-- ───────────── Disparadores ─────────────
create function private.touch() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and to_jsonb(new) ? 'event_id' and to_jsonb(new)->>'event_id' is distinct from to_jsonb(old)->>'event_id' then
    raise exception 'No se puede cambiar de evento' using errcode = '42501';
  end if;
  new.updated_at := now();
  return new;
end $$;

do $$ declare t text; begin
  foreach t in array array['events','members','accommodation','lists','receipts','items','recipes','menu_dishes','timeline','photos','compliments','game_players','game_rolls','favorites'] loop
    execute format('create trigger touch before insert or update on public.%I for each row execute function private.touch()', t);
  end loop;
end $$;

-- Nadie puede ascenderse a sí mismo ni suplantar a otra persona
create function private.guard_member() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.role is distinct from old.role or new.user_id is distinct from old.user_id or new.joined_at is distinct from old.joined_at then
    raise exception 'Cambio no permitido' using errcode = '42501';
  end if;
  if new.deleted_at is distinct from old.deleted_at then
    if old.role = 'owner' then raise exception 'La persona propietaria no puede salir del plan' using errcode = '42501'; end if;
    if new.deleted_at is null and not private.is_owner(old.event_id) then
      raise exception 'Cambio no permitido' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;
create trigger guard before update on public.members for each row
  when (current_setting('nochevieja.join', true) is distinct from 'on') execute function private.guard_member();

create function private.guard_event() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.created_by is distinct from old.created_by then raise exception 'Cambio no permitido' using errcode = '42501'; end if;
  return new;
end $$;
create trigger guard before update on public.events for each row execute function private.guard_event();

-- Registro de actividad: lo escribe el servidor, no se puede falsificar
create function private.log_activity() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v text; s text; i text; who uuid := private.my_member(new.event_id);
begin
  if who is null then return new; end if;
  if tg_table_name = 'items' then
    s := new.name; i := new.icon;
    -- Lo que trae el plan de serie no lo ha añadido nadie: no se anuncia
    if tg_op = 'INSERT' then v := case when new.created_by is null then null when new.completed then 'ha comprado' else 'ha añadido' end;
    elsif new.deleted_at is not null and old.deleted_at is null then v := 'ha quitado';
    elsif new.completed and not old.completed then v := 'ha completado';
    elsif old.completed and not new.completed then v := 'ha vuelto a dejar pendiente';
    elsif new.assigned_to is distinct from old.assigned_to and new.assigned_to is not null then v := 'ha asignado';
    end if;
  elsif tg_table_name = 'lists' then
    s := new.name; i := new.icon;
    if tg_op = 'INSERT' then v := case when new.created_by is null then null else 'ha creado la lista' end;
    elsif new.deleted_at is not null and old.deleted_at is null then v := 'ha eliminado la lista';
    elsif new.archived_at is not null and old.archived_at is null then v := 'ha archivado la lista'; end if;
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
create trigger log after insert or update on public.items for each row execute function private.log_activity();
create trigger log after insert or update on public.lists for each row execute function private.log_activity();
create trigger log after insert on public.photos for each row execute function private.log_activity();
create trigger log after insert on public.receipts for each row execute function private.log_activity();

-- ───────────── RLS ─────────────
do $$ declare t text; begin
  foreach t in array array['events','members','accommodation','lists','receipts','items','recipes','menu_dishes','timeline','photos','compliments','game_players','game_rolls','favorites','activity','invitations','push_subscriptions','push_config'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
  -- Contenido compartido: cualquier miembro puede leer, añadir y editar. El borrado es lógico (recuperable).
  foreach t in array array['accommodation','lists','receipts','items','recipes','menu_dishes','timeline','photos','game_players','game_rolls'] loop
    execute format('grant select, insert, update on public.%I to authenticated', t);
    execute format('create policy leer on public.%I for select to authenticated using (private.is_member(event_id))', t);
    execute format('create policy crear on public.%I for insert to authenticated with check (private.is_member(event_id))', t);
    execute format('create policy editar on public.%I for update to authenticated using (private.is_member(event_id)) with check (private.is_member(event_id))', t);
  end loop;
end $$;

grant select, update on public.events to authenticated;
create policy leer on public.events for select to authenticated using (private.is_member(id));
create policy editar on public.events for update to authenticated using (private.is_member(id)) with check (private.is_member(id));

grant select, update on public.members to authenticated;
create policy leer on public.members for select to authenticated using (private.is_member(event_id));
create policy editar on public.members for update to authenticated
  using (user_id = (select auth.uid()) or private.is_owner(event_id))
  with check (user_id = (select auth.uid()) or private.is_owner(event_id));

grant select, insert, update on public.compliments to authenticated;
create policy leer on public.compliments for select to authenticated using (private.is_member(event_id));
create policy crear on public.compliments for insert to authenticated
  with check (private.is_member(event_id) and (from_member is null or from_member = private.my_member(event_id)));
create policy editar on public.compliments for update to authenticated
  using (private.is_member(event_id) and (from_member = private.my_member(event_id) or to_member = private.my_member(event_id) or private.is_owner(event_id)))
  with check (private.is_member(event_id));

grant select, insert, update on public.favorites to authenticated;
create policy leer on public.favorites for select to authenticated using (member_id = private.my_member(event_id));
create policy crear on public.favorites for insert to authenticated with check (member_id = private.my_member(event_id));
create policy editar on public.favorites for update to authenticated
  using (member_id = private.my_member(event_id)) with check (member_id = private.my_member(event_id));

grant select on public.activity to authenticated;
create policy leer on public.activity for select to authenticated using (private.is_member(event_id));

-- Invitaciones: solo la persona propietaria, y nunca se expone el hash
grant select (id, event_id, created_at, expires_at, revoked_at, uses) on public.invitations to authenticated;
create policy leer on public.invitations for select to authenticated using (private.is_owner(event_id));

grant select, insert, update, delete on public.push_subscriptions to authenticated;
create policy propio on public.push_subscriptions for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy nadie on public.push_config for all to authenticated, anon using (false) with check (false);

-- ───────────── RPC ─────────────
create function public.create_event(p_event jsonb, p_member jsonb) returns void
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
  values (e, p_event->>'name', (p_event->>'guest_count')::int, (p_event->>'budget')::numeric, coalesce((p_event->>'grape_reserve')::int, 12), u);
  insert into public.members(id, event_id, user_id, display_name, avatar, diet, allergies, role)
  values ((p_member->>'id')::uuid, e, u, p_member->>'display_name', coalesce(p_member->>'avatar','🎅'),
          coalesce(p_member->>'diet','omnivoro'), coalesce(p_member->>'allergies',''), 'owner');
end $$;

create function public.create_invitation(p_event uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare t text := translate(encode(extensions.gen_random_bytes(32), 'base64'), '+/=', '-_');
begin
  if not private.is_owner(p_event) then raise exception 'Solo quien creó el plan puede invitar' using errcode = '42501'; end if;
  insert into public.invitations(event_id, token_hash, created_by) values (p_event, sha256(convert_to(t,'UTF8')), auth.uid());
  return t;
end $$;

create function public.revoke_invitation(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.invitations set revoked_at = now()
  where id = p_id and revoked_at is null and private.is_owner(event_id);
  if not found then raise exception 'Invitación no encontrada' using errcode = '42501'; end if;
end $$;

-- Datos mínimos para la pantalla «Te han invitado»
create function public.peek_invitation(p_token text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('name', e.name, 'host', (select display_name from public.members where event_id = e.id and role = 'owner' limit 1))
  from public.invitations i join public.events e on e.id = i.event_id
  where i.token_hash = sha256(convert_to(p_token,'UTF8')) and i.revoked_at is null and i.expires_at > now()
$$;

create function public.join_event(p_token text, p_member jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); inv public.invitations; m public.members;
begin
  if u is null then raise exception 'Hay que entrar primero' using errcode = '42501'; end if;
  select * into inv from public.invitations
   where token_hash = sha256(convert_to(p_token,'UTF8')) and revoked_at is null and expires_at > now() for update;
  if not found then raise exception 'Esta invitación ya no es válida' using errcode = '42501'; end if;
  select * into m from public.members where event_id = inv.event_id and user_id = u;
  if found then
    if m.deleted_at is not null then raise exception 'Se ha retirado tu acceso a este plan' using errcode = '42501'; end if;
    return inv.event_id;
  end if;
  insert into public.members(id, event_id, user_id, display_name, avatar, diet, allergies)
  values ((p_member->>'id')::uuid, inv.event_id, u, p_member->>'display_name', coalesce(p_member->>'avatar','🎅'),
          coalesce(p_member->>'diet','omnivoro'), coalesce(p_member->>'allergies',''));
  update public.invitations set uses = uses + 1 where id = inv.id;
  insert into public.activity(event_id, member_id, verb, subject, icon)
  values (inv.event_id, (p_member->>'id')::uuid, 'se ha unido a', 'la fiesta', '🎉');
  return inv.event_id;
end $$;

revoke all on function public.create_event, public.create_invitation, public.revoke_invitation, public.join_event, public.peek_invitation from public, anon;
grant execute on function public.create_event, public.create_invitation, public.revoke_invitation, public.join_event to authenticated;
grant execute on function public.peek_invitation to anon, authenticated;

-- ───────────── Fotos (almacenamiento privado) ─────────────
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('fiesta', 'fiesta', false, 6291456, array['image/jpeg','image/webp','image/png'])
on conflict (id) do nothing;
create policy "fiesta leer" on storage.objects for select to authenticated
  using (bucket_id = 'fiesta' and private.is_member(private.safe_uuid((storage.foldername(name))[1])));
create policy "fiesta subir" on storage.objects for insert to authenticated
  with check (bucket_id = 'fiesta' and private.is_member(private.safe_uuid((storage.foldername(name))[1])));

-- ───────────── Tiempo real ─────────────
alter publication supabase_realtime add table public.events, public.members, public.accommodation, public.lists, public.receipts, public.items,
  public.recipes, public.menu_dishes, public.timeline, public.photos, public.compliments, public.game_players, public.game_rolls, public.favorites, public.activity;
create policy "fiesta presencia leer" on realtime.messages for select to authenticated
  using (realtime.topic() like 'evento:%' and private.is_member(private.safe_uuid(substr(realtime.topic(), 8))));
create policy "fiesta presencia escribir" on realtime.messages for insert to authenticated
  with check (realtime.topic() like 'evento:%' and private.is_member(private.safe_uuid(substr(realtime.topic(), 8))));
