alter table home.contact_hits add column if not exists direct boolean not null default true;

create table if not exists home.contact_queue (
  id bigint generated always as identity primary key,
  topic text not null,
  app text not null default '',
  email text not null default '',
  lang text not null default 'de',
  message text not null,
  at timestamptz not null default now()
);
alter table home.contact_queue enable row level security;
revoke all on home.contact_queue from public, anon, authenticated;

create table if not exists home.contact_settings (
  id int primary key default 1 check (id = 1),
  digest_key text not null default gen_random_uuid()::text || gen_random_uuid()::text,
  last_digest date
);
insert into home.contact_settings (id) values (1) on conflict do nothing;
alter table home.contact_settings enable row level security;
revoke all on home.contact_settings from public, anon, authenticated;

-- 18:00 in Berlin all year round, with two more tries; the function sends once a day at most
select cron.schedule('home-contact-digest', '0,20,40 16,17 * * *', $$
  select net.http_post(
    url := 'https://obwtpegujjuwcsvmadqg.supabase.co/functions/v1/contact',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-digest-key', (select digest_key from home.contact_settings where id = 1)),
    body := '{}'::jsonb,
    timeout_milliseconds := 20000
  )
  where extract(hour from now() at time zone 'Europe/Berlin') = 18
    and exists (select 1 from home.contact_queue)
$$);
