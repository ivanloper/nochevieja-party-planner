-- Looks y playlists que añade el grupo. Los ve todo el plan; los cambia quien los añadió o quien organiza.

create table public.looks (
  id uuid primary key,
  event_id uuid not null references public.events(id) on delete cascade,
  gender text not null check (gender in ('mujer', 'hombre')),
  title text not null check (char_length(title) between 1 and 80),
  text text not null default '' check (char_length(text) <= 300),
  items jsonb not null default '[]' check (jsonb_typeof(items) = 'array' and pg_column_size(items) < 4000),
  image_path text check (char_length(image_path) <= 200),
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  foreign key (created_by, event_id) references public.members(id, event_id)
);
create table public.playlists (
  id uuid primary key,
  event_id uuid not null references public.events(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 80),
  url text not null check (url ~* '^https?://[^[:space:]]+$' and char_length(url) <= 500),
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  foreign key (created_by, event_id) references public.members(id, event_id)
);

do $$ declare t text; begin
  foreach t in array array['looks', 'playlists'] loop
    execute format('create index on public.%I (event_id)', t);
    execute format('create index on public.%I (created_by, event_id)', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('grant select, insert, update on public.%I to authenticated', t);
    execute format('create policy leer on public.%I for select to authenticated using (private.is_member(event_id))', t);
    execute format('create policy crear on public.%I for insert to authenticated with check (private.is_member(event_id))', t);
    execute format('create policy editar on public.%I for update to authenticated using (private.is_member(event_id)) with check (private.is_member(event_id))', t);
    execute format('create trigger touch before insert or update on public.%I for each row execute function private.touch()', t);
    execute format('create trigger creator before insert or update on public.%I for each row execute function private.guard_creator()', t);
    execute format('create trigger audit after update on public.%I for each row execute function private.audit_other()', t);
  end loop;
end $$;

alter publication supabase_realtime add table public.looks, public.playlists;
