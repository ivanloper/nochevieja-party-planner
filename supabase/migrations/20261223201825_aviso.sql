-- Aviso de los últimos diez minutos: sale 10 minutos antes de la medianoche de cada plan, en su zona horaria.
-- La función del servidor anota su dirección y sus claves la primera vez que alguien activa el aviso.
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- El año que se despide si justo ahora toca avisar; si no, nada
create function private.midnight_due(at timestamptz default now()) returns int
language sql stable security definer set search_path = '' as $$
  select extract(year from e.event_date at time zone e.timezone)::int - 1 from public.events e
  where date_trunc('minute', at) = date_trunc('minute', e.event_date) - interval '10 minutes' limit 1
$$;

create function private.send_midnight_alert() returns void
language sql security definer set search_path = '' as $$
  select net.http_post(
    url := c.function_url,
    headers := jsonb_build_object('content-type', 'application/json', 'x-cron-secret', c.cron_secret),
    body := jsonb_build_object('year', private.midnight_due()), timeout_milliseconds := 30000)
  from public.push_config c
  where c.function_url is not null and private.midnight_due() is not null
$$;
revoke all on function private.midnight_due(timestamptz), private.send_midnight_alert() from public, anon, authenticated;
select cron.schedule('aviso-medianoche', '* * * * *', 'select private.send_midnight_alert()');
