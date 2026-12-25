-- Avisos del grupo. La actividad ya la escriben disparadores en la misma transacción que cada acción:
-- de cada línea de actividad salen los avisos de cada persona, y esa tabla es la cola de envío push.

alter table public.activity add column kind text, add column entity_id text, add column target uuid;
alter table public.push_subscriptions add column device_name text not null default '' check (char_length(device_name) <= 80),
  add column midnight boolean not null default true;

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  activity_id uuid references public.activity(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  member_id uuid not null,
  actor_id uuid,
  kind text not null,
  category text not null,
  title text not null,
  body text not null,
  route text not null default '/avisos/',
  priority boolean not null default false,
  in_app boolean not null default true,
  push_state text not null default 'no' check (push_state in ('no', 'pendiente', 'enviando', 'enviada', 'fallida', 'sin_dispositivo', 'silenciada')),
  attempts smallint not null default 0,
  claimed_at timestamptz,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  unique (activity_id, member_id),
  foreign key (member_id, event_id) references public.members(id, event_id) on delete cascade
);
create index on public.notifications (member_id, created_at desc);
create index on public.notifications (event_id);
create index on public.notifications (push_state) where push_state in ('pendiente', 'enviando');

create table public.notification_preferences (
  member_id uuid not null,
  event_id uuid not null references public.events(id) on delete cascade,
  category text not null check (category in ('participantes', 'productos', 'listas', 'aportaciones', 'comunes', 'compras', 'tareas', 'grupo', 'admin')),
  in_app boolean not null default true,
  push boolean, -- sin valor: solo lo que le afecta
  updated_at timestamptz not null default now(),
  primary key (member_id, category),
  foreign key (member_id, event_id) references public.members(id, event_id) on delete cascade
);
create table public.notification_settings (
  member_id uuid primary key,
  event_id uuid not null references public.events(id) on delete cascade,
  pause_until timestamptz,
  group_minutes smallint not null default 2 check (group_minutes between 0 and 720),
  digest boolean not null default false,
  urgent boolean not null default true,
  foreign key (member_id, event_id) references public.members(id, event_id) on delete cascade
);
create table public.notification_delivery_log (
  id bigint generated always as identity primary key,
  notification_id uuid not null references public.notifications(id) on delete cascade,
  subscription_id uuid,
  status text not null,
  error_code int,
  created_at timestamptz not null default now()
);
create index on public.notification_delivery_log (notification_id);
create index on public.notification_preferences (event_id);
create index on public.notification_settings (event_id);

alter table public.notifications enable row level security;
alter table public.notification_preferences enable row level security;
alter table public.notification_settings enable row level security;
alter table public.notification_delivery_log enable row level security;
revoke all on public.notifications, public.notification_preferences, public.notification_settings, public.notification_delivery_log from anon, authenticated;
grant all on public.notifications, public.notification_preferences, public.notification_settings, public.notification_delivery_log to service_role;
grant select on public.notifications to authenticated;
grant select, insert, update, delete on public.notification_preferences, public.notification_settings to authenticated;
create policy leer on public.notifications for select to authenticated using (member_id = private.my_member(event_id));
create policy propio on public.notification_preferences for all to authenticated
  using (member_id = private.my_member(event_id)) with check (member_id = private.my_member(event_id));
create policy propio on public.notification_settings for all to authenticated
  using (member_id = private.my_member(event_id)) with check (member_id = private.my_member(event_id));

-- ───────────── De qué va cada cosa ─────────────
create function private.category(kind text) returns text
language sql immutable set search_path = '' as $$
  select case
    when kind = 'participant.joined' then 'participantes'
    when kind like 'product.%' then 'productos'
    when kind = 'list.created' then 'listas'
    when kind like 'contribution.%' then 'aportaciones'
    when kind like 'common_purchase.%' then 'comunes'
    when kind like 'purchase.%' then 'compras'
    when kind like 'task.%' then 'tareas'
    when kind in ('poll.created', 'photo.uploaded') then 'grupo'
  end
$$;

create function private.title_of(kind text) returns text
language sql immutable set search_path = '' as $$
  select case
    when kind = 'participant.joined' then '¡Nuevo participante! 🎉'
    when kind = 'product.created' then 'Nuevo producto añadido'
    when kind like 'product.%' then 'Pedido del grupo'
    when kind = 'list.created' then 'Nueva lista creada'
    when kind = 'contribution.updated' then 'Aportación actualizada'
    when kind like 'contribution.%' then 'Nueva aportación'
    when kind like 'common_purchase.%' then 'Compra común'
    when kind like 'purchase.%' then 'Compras'
    when kind like 'task.%' then 'Tareas'
    else 'Novedad del grupo'
  end
$$;

create function private.involved(m uuid, item text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.items i where i.id::text = item and (m in (i.owner_id, i.assigned_to, i.created_by)
    or exists (select 1 from public.responses r where r.item_id = i.id and r.member_id = m and r.response = 'quiero' and r.deleted_at is null)
    or exists (select 1 from public.purchase_members p where p.item_id = i.id and p.member_id = m and p.status <> 'no_participa' and p.deleted_at is null)))
$$;

-- Lo que interrumpe a un participante si no ha elegido otra cosa. Quien organiza y quien es destinatario reciben todo.
create function private.default_push(kind text, m uuid, item text) returns boolean
language sql stable security definer set search_path = '' as $$
  select case
    when kind in ('participant.joined', 'product.created', 'list.created', 'common_purchase.created', 'poll.created', 'photo.uploaded') then true
    when kind like 'product.%' or kind like 'common_purchase.%' or kind like 'purchase.%' then private.involved(m, item)
    else false
  end
$$;

create function private.route_of(a public.activity, mine boolean) returns text
language sql stable security definer set search_path = '' as $$
  select case
    when a.kind = 'participant.joined' then '/participantes/'
    when a.kind like 'product.%' then coalesce('/listas/ver/?id=' || (select i.list_id::text from public.items i where i.id::text = a.entity_id), '/listas/')
    when a.kind = 'list.created' then '/listas/ver/?id=' || a.entity_id
    when a.kind like 'contribution.%' then '/participantes/ver/?id=' || a.member_id
    when a.kind = 'purchase.assigned' then '/compra/?v=comprar'
    when a.kind like 'common_purchase.%' then '/compra/'
    when a.kind like 'purchase.%' then '/compra/?v=comprado'
    when a.kind like 'task.%' then case when mine then '/mi/' else '/participantes/ver/?id=' || a.member_id end
    when a.kind = 'poll.created' then '/votaciones/'
    when a.kind = 'photo.uploaded' then '/fotos/'
    else '/avisos/'
  end
$$;

-- Envío al momento: la base de datos llama a la función del servidor cuando la transacción ya es firme
create function private.kick_push() returns void
language sql security definer set search_path = '' as $$
  select net.http_post(url := c.function_url,
    headers := jsonb_build_object('content-type', 'application/json', 'x-cron-secret', c.cron_secret),
    body := '{"cola":true}'::jsonb, timeout_milliseconds := 30000)
  from public.push_config c
  where c.function_url is not null and exists (select 1 from public.notifications where push_state in ('pendiente', 'enviando'))
$$;
select cron.schedule('avisos-cola', '* * * * *', 'select private.kick_push()');

create function private.fan_out() returns trigger
language plpgsql security definer set search_path = '' as $$
declare cat text := private.category(new.kind); actor text; party text; r record; pref public.notification_preferences;
  mine boolean; boss boolean; inapp boolean; pushes boolean; urgent boolean := false; txt text;
begin
  if cat is null or new.member_id is null then return new; end if;
  select display_name into actor from public.members where id = new.member_id;
  select name into party from public.events where id = new.event_id;
  for r in select id, role from public.members where event_id = new.event_id and deleted_at is null
      and (claimed_at is not null or role = 'owner') and id <> new.member_id loop
    mine := coalesce(r.id = new.target, false); boss := r.role = 'owner';
    select * into pref from public.notification_preferences where member_id = r.id and category = cat;
    inapp := coalesce(pref.in_app, true);
    pushes := coalesce(pref.push, boss or mine or private.default_push(new.kind, r.id, new.entity_id));
    continue when not inapp and not pushes;
    txt := case
      when new.kind = 'participant.joined' then actor || ' se ha unido a ' || party
      when mine and new.kind in ('task.assigned', 'purchase.assigned', 'common_purchase.assigned') then actor || ' te ha encargado ' || new.subject
      when mine and new.verb like 'ha invitado%' then actor || ' te invita a la compra de ' || new.subject
      else actor || ' ' || new.verb || ' ' || new.subject end;
    insert into public.notifications(activity_id, event_id, member_id, actor_id, kind, category, title, body, route, priority, in_app, push_state)
    values (new.id, new.event_id, r.id, new.member_id, new.kind, cat, private.title_of(new.kind), txt, private.route_of(new, mine),
            mine or new.kind = 'participant.joined', inapp, case when pushes then 'pendiente' else 'no' end)
    on conflict (activity_id, member_id) do nothing;
    urgent := urgent or (pushes and (mine or new.kind = 'participant.joined'));
  end loop;
  if urgent then perform private.kick_push(); end if;
  return new;
end $$;

-- El alta escribe su línea sin tipo: se le pone aquí
create function private.tag_activity() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.kind is null and new.verb = 'ya está' then new.kind := 'participant.joined'; new.entity_id := new.member_id::text; end if;
  return new;
end $$;
create trigger tag before insert on public.activity for each row execute function private.tag_activity();
create trigger notify after insert on public.activity for each row execute function private.fan_out();

create or replace function private.log_activity() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v text; s text; i text; k text; ent text; tgt uuid; other text; who uuid := private.my_member(new.event_id); it public.items;
begin
  if who is null or current_setting('nochevieja.derive', true) = 'on' then return new; end if;
  if tg_table_name = 'items' then
    if new.visibility = 'privado' then return new; end if; -- lo privado no se anuncia
    s := trim(new.name || ' ' || new.brand); i := new.icon; ent := new.id::text;
    if tg_op = 'INSERT' then
      -- Lo que trae el plan de serie no lo ha añadido nadie: no se anuncia
      v := case when new.created_by is null then null when new.entry_type = 'product' then 'ha añadido'
        when new.entry_type = 'bring' then 'lleva' when new.entry_type = 'task' then 'ha apuntado la tarea' else 'propone comprar' end;
      k := case new.entry_type when 'product' then 'product.created' when 'bring' then 'contribution.created' when 'task' then 'task.created' else 'common_purchase.created' end;
      if new.entry_type = 'task' and new.assigned_to <> who then tgt := new.assigned_to; k := 'task.assigned'; end if;
    elsif new.deleted_at is not null and old.deleted_at is null then v := 'ha quitado'; k := 'item.removed';
    elsif new.entry_type in ('bring', 'task') and new.completed and not old.completed then
      v := case new.entry_type when 'bring' then 'ya ha traído' else 'ha hecho' end;
      k := case new.entry_type when 'bring' then 'contribution.updated' else 'task.completed' end;
    elsif new.entry_type in ('bring', 'task') and old.completed and not new.completed then v := 'ha vuelto a dejar pendiente'; k := 'item.reopened';
    elsif new.status = 'confirmado' and old.status <> 'confirmado' then v := 'confirma que lleva'; k := 'contribution.confirmed';
    elsif new.assigned_to is distinct from old.assigned_to and new.assigned_to is not null then
      k := case new.entry_type when 'task' then 'task.assigned' when 'common' then 'common_purchase.assigned' else 'purchase.assigned' end;
      if new.assigned_to = who then v := 'se encarga de';
      else select display_name into other from public.members where id = new.assigned_to; v := 'ha encargado a ' || other || ':'; tgt := new.assigned_to; end if;
    elsif new.entry_type = 'bring' and new.quantity <> old.quantity then v := 'ha cambiado lo que lleva:'; k := 'contribution.updated';
    end if;
  elsif tg_table_name in ('responses', 'purchase_members', 'purchases') then
    select * into it from public.items where id = new.item_id;
    if it.visibility = 'privado' then return new; end if;
    s := trim(it.name || ' ' || it.brand); i := it.icon; ent := it.id::text;
    if tg_table_name = 'purchase_members' and new.member_id <> who then
      if tg_op = 'INSERT' and new.status = 'invitado' then
        select display_name into other from public.members where id = new.member_id;
        v := 'ha invitado a ' || other || ' a la compra de'; k := 'common_purchase.updated'; tgt := new.member_id;
      end if;
    elsif new.member_id <> who then return new;
    elsif tg_table_name = 'purchases' then v := case when tg_op = 'INSERT' then 'ha comprado' end; k := 'purchase.recorded';
    elsif tg_table_name = 'responses' then
      if new.response = 'quiero' and it.owner_id is distinct from who then
        if tg_op = 'INSERT' or old.response <> 'quiero' then v := 'quiere'; k := 'product.response_created';
        elsif new.quantity <> old.quantity then v := 'ha cambiado su pedido de'; k := 'product.response_updated'; end if;
      end if;
    elsif new.status = 'confirmado' and it.owner_id is distinct from who and (tg_op = 'INSERT' or old.status <> 'confirmado') then
      v := 'participa en la compra de'; k := 'common_purchase.member_joined';
    end if;
  elsif tg_table_name = 'lists' then
    s := new.name; i := new.icon; ent := new.id::text;
    if tg_op = 'INSERT' then v := case when new.created_by is null then null else 'ha creado la lista' end; k := 'list.created';
    elsif new.deleted_at is not null and old.deleted_at is null then v := 'ha eliminado la lista'; k := 'list.removed';
    elsif new.archived_at is not null and old.archived_at is null then v := 'ha archivado la lista'; k := 'list.archived'; end if;
  elsif tg_table_name = 'entry_coverage' and tg_op = 'INSERT' then
    select name, icon, owner_id, id::text into s, i, tgt, ent from public.items where id = new.supply_id;
    v := 'comparte'; k := 'contribution.updated'; tgt := nullif(tgt, who);
  elsif tg_table_name = 'polls' and tg_op = 'INSERT' then
    s := new.question; i := '🗳️'; v := 'pregunta'; k := 'poll.created'; ent := new.id::text;
  elsif tg_table_name = 'photos' and tg_op = 'INSERT' then
    s := coalesce(nullif(new.challenge,''), 'una foto'); i := '📸'; v := 'ha subido'; k := 'photo.uploaded'; ent := new.id::text;
  elsif tg_table_name = 'receipts' and tg_op = 'INSERT' then
    s := coalesce(nullif(new.store,''), 'un ticket'); i := '🧾'; v := 'ha escaneado el ticket de'; k := 'purchase.recorded'; ent := new.id::text;
  end if;
  if v is not null then
    insert into public.activity(event_id, member_id, verb, subject, icon, kind, entity_id, target) values (new.event_id, who, v, s, i, k, ent, tgt);
  end if;
  return new;
end $$;

-- Una compra que queda completa (lo calcula la base de datos) también se anuncia
create function private.log_done() returns trigger
language plpgsql security definer set search_path = '' as $$
declare who uuid := private.my_member(new.event_id);
begin
  if who is not null and new.visibility <> 'privado' then
    insert into public.activity(event_id, member_id, verb, subject, icon, kind, entity_id)
    values (new.event_id, who, 'ha completado la compra de', trim(new.name || ' ' || new.brand), new.icon,
            case new.entry_type when 'common' then 'common_purchase.completed' else 'purchase.completed' end, new.id::text);
  end if;
  return new;
end $$;
create trigger done after update on public.items for each row
  when (new.completed and not old.completed and new.entry_type in ('common', 'product')) execute function private.log_done();

-- ───────────── Intentos de acceso fallidos ─────────────
create function private.watch_attempts() returns trigger
language plpgsql security definer set search_path = '' as $$
declare m public.members;
begin
  if new.member_id is null or (select count(*) from private.claim_attempts where member_id = new.member_id and at > now() - interval '15 minutes') <> 5 then return new; end if;
  select * into m from public.members where id = new.member_id;
  insert into public.notifications(event_id, member_id, kind, category, title, body, route, priority, push_state)
  select m.event_id, o.id, 'access.incident', 'admin', 'Problema de acceso 🔑', 'Cinco intentos fallidos de entrar como ' || m.display_name, '/organizar/', true, 'pendiente'
  from public.members o where o.event_id = m.event_id and o.role = 'owner' and o.deleted_at is null;
  perform private.kick_push();
  return new;
end $$;
create trigger watch after insert on private.claim_attempts for each row execute function private.watch_attempts();

-- ───────────── Cola de envío (solo la función del servidor) ─────────────
create function private.devices(m uuid) returns setof public.push_subscriptions
language sql stable security definer set search_path = '' as $$
  select p.* from public.push_subscriptions p where exists (select 1 from public.participant_sessions s
    where s.auth_user_id = p.user_id and s.member_id = m and s.revoked_at is null and s.expires_at > now())
$$;

create function public.push_claim() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare out jsonb;
begin
  update public.notifications set push_state = 'pendiente' where push_state = 'enviando' and claimed_at < now() - interval '5 minutes';
  -- lo atrasado se queda en la bandeja: no suena de golpe horas después
  update public.notifications set push_state = 'silenciada' where push_state = 'pendiente' and created_at < now() - interval '12 hours';
  update public.notifications n set push_state = 'silenciada' from public.notification_settings s
   where n.push_state = 'pendiente' and s.member_id = n.member_id and s.pause_until > now() and not (n.priority and s.urgent);
  update public.notifications n set push_state = 'sin_dispositivo' where n.push_state = 'pendiente' and not exists (select 1 from private.devices(n.member_id));

  with cand as (
    select n.id, n.member_id, n.created_at, n.priority and coalesce(s.urgent, true) as now_, coalesce(s.group_minutes, 2) as wait,
      case when n.priority and coalesce(s.urgent, true) then n.id::text when s.digest then 'resumen' else n.category end as grupo
    from public.notifications n left join public.notification_settings s on s.member_id = n.member_id
    where n.push_state = 'pendiente' for update of n skip locked),
  due as (
    select member_id, grupo from cand group by member_id, grupo
    having bool_or(now_) or min(created_at) <= now() - make_interval(mins => max(wait))),
  taken as (
    update public.notifications n set push_state = 'enviando', claimed_at = now(), attempts = n.attempts + 1
    from cand c join due d using (member_id, grupo) where n.id = c.id
    returning n.*, c.grupo, c.now_),
  msg as (
    select member_id, grupo, count(*) as n, bool_or(now_) as urgent, bool_and(kind = 'product.created') as products,
      array_agg(id order by created_at) as ids, min(title) as title, min(body) as body, min(route) as route
    from taken group by member_id, grupo)
  select coalesce(jsonb_agg(jsonb_build_object(
      'member_id', m.member_id, 'ids', to_jsonb(m.ids), 'urgent', m.urgent,
      'title', case when m.n = 1 then m.title else (select e.name from public.events e join public.members mm on mm.event_id = e.id where mm.id = m.member_id) end,
      'body', case when m.n = 1 then m.body
        when m.products then m.n || ' nuevos productos añadidos a la compra del grupo'
        else m.n || ' novedades ' || case m.grupo when 'productos' then 'de productos' when 'listas' then 'de listas' when 'aportaciones' then 'de aportaciones'
          when 'comunes' then 'de compras comunes' when 'compras' then 'de compras' when 'tareas' then 'de tareas' when 'participantes' then 'de participantes' else 'del grupo' end end,
      'url', case when m.n = 1 then m.route else '/avisos/' end,
      'tag', case when m.n = 1 then m.ids[1]::text else m.grupo end,
      'subs', (select jsonb_agg(jsonb_build_object('id', d.id, 'endpoint', d.endpoint, 'p256dh', d.p256dh, 'auth', d.auth)) from private.devices(m.member_id) d)
    ) order by m.urgent desc), '[]'::jsonb) into out from msg m;
  return out;
end $$;

-- p_results: [{ids, subscription_id, ok, status}], uno por aviso y dispositivo
create function public.push_done(p_results jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare r jsonb; done uuid[]; tried uuid[] := array[]::uuid[];
begin
  for r in select * from jsonb_array_elements(p_results) loop
    select array_agg(x::uuid) into done from jsonb_array_elements_text(r->'ids') x;
    tried := tried || done;
    insert into public.notification_delivery_log(notification_id, subscription_id, status, error_code)
    select n.id, (r->>'subscription_id')::uuid, case when (r->>'ok')::boolean then 'enviada' else 'fallida' end, (r->>'status')::int
    from public.notifications n where n.id = any (done);
    if (r->>'ok')::boolean then update public.notifications set push_state = 'enviada' where id = any (done);
    elsif (r->>'status')::int in (404, 410) then delete from public.push_subscriptions where id = (r->>'subscription_id')::uuid;
    end if;
  end loop;
  update public.notifications set push_state = case when attempts < 3 then 'pendiente' else 'fallida' end
   where id = any (tried) and push_state = 'enviando';
end $$;

-- ───────────── Desde la app ─────────────
create function public.mark_read(p_event uuid, p_ids uuid[] default null) returns void
language sql security definer set search_path = '' as $$
  update public.notifications set read_at = now()
   where member_id = private.my_member(p_event) and read_at is null and (p_ids is null or id = any (p_ids))
$$;

create function public.test_notification(p_event uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.my_member(p_event);
begin
  if me is null then raise exception 'Cambio no permitido' using errcode = '42501'; end if;
  if exists (select 1 from public.notifications where member_id = me and kind = 'test' and created_at > now() - interval '15 seconds') then
    raise exception 'Espera unos segundos antes de probar otra vez' using errcode = '54000';
  end if;
  insert into public.notifications(event_id, member_id, kind, category, title, body, route, priority, push_state)
  values (p_event, me, 'test', 'grupo', 'Aviso de prueba 🔔', 'Si lees esto, este móvil recibe los avisos de Nochevieja.', '/avisos/', true, 'pendiente');
  perform private.kick_push();
end $$;

-- Lo que quien organiza necesita saber para ayudar a alguien que no consigue entrar
create function public.access_report(p_event uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_owner(p_event) then raise exception 'Cambio no permitido' using errcode = '42501'; end if;
  return jsonb_build_object(
    'failed', coalesce((select jsonb_agg(jsonb_build_object('member_id', a.member_id, 'attempts', a.n)) from (
        select c.member_id, count(*) as n from private.claim_attempts c join public.members m on m.id = c.member_id
        where m.event_id = p_event and c.at > now() - interval '1 day' group by c.member_id) a), '[]'),
    'unfinished', (select count(*) from auth.users u where u.is_anonymous and u.created_at > now() - interval '7 days'
        and not exists (select 1 from public.participant_sessions s where s.auth_user_id = u.id)),
    'push_members', coalesce((select jsonb_agg(m.id) from public.members m where m.event_id = p_event and m.deleted_at is null and exists (select 1 from private.devices(m.id))), '[]'),
    'used_without_session', coalesce((select jsonb_agg(distinct i.member_id) from public.invitations i
        where i.event_id = p_event and i.used_at is not null and i.revoked_at is null
        and not exists (select 1 from public.participant_sessions s where s.member_id = i.member_id)), '[]'));
end $$;

-- ───────────── Alta repetible ─────────────
-- Si la red se corta después de guardar, repetir el alta desde el mismo móvil devuelve la misma plaza
create or replace function public.register_member(p_event uuid, p_nickname text, p_password text, p_device text default '') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); m uuid := gen_random_uuid(); other text; same uuid;
  nick text := btrim(left(btrim(regexp_replace(coalesce(p_nickname, ''), '\s+', ' ', 'g')), 40));
begin
  if u is null then raise exception 'Hay que entrar primero' using errcode = '42501'; end if;
  select x.id, x.display_name into same, other from public.participant_sessions s join public.members x on x.id = s.member_id
   where s.event_id = p_event and s.auth_user_id = u and s.revoked_at is null and s.expires_at > now() and x.deleted_at is null;
  if found then
    if private.username_norm(other) = private.username_norm(nick) then return jsonb_build_object('ok', true, 'event_id', p_event, 'member_id', same); end if;
    return jsonb_build_object('ok', false, 'error', format('Este dispositivo ya está dentro como %s.', other));
  end if;
  if not exists (select 1 from public.events where id = p_event and open_signup) then
    return jsonb_build_object('ok', false, 'error', 'Las inscripciones están cerradas. Habla con quien organiza.');
  end if;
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

revoke all on function private.category(text), private.title_of(text), private.involved(uuid, text), private.default_push(text, uuid, text),
  private.route_of(public.activity, boolean), private.kick_push(), private.fan_out(), private.tag_activity(), private.log_done(), private.watch_attempts(), private.devices(uuid)
  from public, anon, authenticated;
revoke all on function public.push_claim(), public.push_done(jsonb) from public, anon, authenticated;
grant execute on function public.push_claim(), public.push_done(jsonb) to service_role;
revoke all on function public.mark_read(uuid, uuid[]), public.test_notification(uuid), public.access_report(uuid) from public, anon;
grant execute on function public.mark_read(uuid, uuid[]), public.test_notification(uuid), public.access_report(uuid) to authenticated;

alter publication supabase_realtime add table public.notifications;

-- Entrar con usuario y contraseña
create or replace function public.recover_access(p_username text, p_code text, p_device text default '') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); name text := private.username_norm(p_username); m public.members; other text; ok boolean := false;
  fail constant text := 'El usuario o la contraseña no coinciden. Revisa que estén bien escritos o pide ayuda a quien organiza.';
begin
  if u is null then raise exception 'Hay que entrar primero' using errcode = '42501'; end if;
  delete from private.claim_attempts where at < now() - interval '1 day';
  if (select count(*) from private.claim_attempts where user_id = u and at > now() - interval '15 minutes') >= 8
     or (select count(*) from private.claim_attempts a join public.members x on x.id = a.member_id
         where x.username = name and x.deleted_at is null and a.at > now() - interval '15 minutes') >= 30 then
    return jsonb_build_object('ok', false, 'error', 'Demasiados intentos. Espera un cuarto de hora.');
  end if;
  -- La contraseña solo se cifra contra las cuentas con ese usuario. En una sola consulta, PostgreSQL la cifraba contra
  -- todas las guardadas y la entrada tardaba más cuantas más cuentas hubiera, hasta agotar el tiempo de la petición.
  for m in select * from public.members x where x.username in (name, private.username_from(p_username)) and x.deleted_at is null order by x.joined_at desc loop
    ok := exists (select 1 from private.passwords p where p.member_id = m.id and p.hash = extensions.crypt(p_code, p.hash))
      or exists (select 1 from public.recovery_codes c where c.member_id = m.id and c.revoked_at is null and c.code_hash = private.code_hash(p_code));
    exit when ok;
  end loop;
  if not ok then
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
