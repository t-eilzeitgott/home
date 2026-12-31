create schema if not exists home;
revoke all on schema home from public, anon, authenticated;

create table if not exists home.contact_hits (
  id bigint generated always as identity primary key,
  sender text not null,
  at timestamptz not null default now()
);
create index if not exists contact_hits_at on home.contact_hits (at);
alter table home.contact_hits enable row level security;
revoke all on home.contact_hits from public, anon, authenticated;
