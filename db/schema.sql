create table if not exists site (
  id text primary key,
  user_id text not null references "user"(id) on delete cascade,
  name text not null,
  origin text not null,
  created_at timestamptz not null default now(),
  unique (user_id, origin)
);

create table if not exists event (
  id bigserial primary key,
  site_id text not null references site(id) on delete cascade,
  ts timestamptz not null default now(),
  type text not null constraint event_type_allowed check (type in ('pageview', 'engagement', 'event')),
  visitor_id text,
  session_id text,
  path text not null,
  referrer text,
  source text,
  medium text,
  campaign text,
  channel text,
  country text,
  region text,
  city text,
  device text,
  browser text,
  os text,
  engaged_ms integer,
  name text
);

alter table event add column if not exists name text;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conrelid = 'event'::regclass and conname = 'event_type_allowed'
  ) then
    alter table event drop constraint if exists event_type_check,
      add constraint event_type_allowed check (type in ('pageview', 'engagement', 'event'));
  end if;
end $$;

create index if not exists event_site_ts on event (site_id, ts);

create table if not exists visitor_presence (
  site_id text not null references site(id) on delete cascade,
  visitor_id text not null,
  path text not null,
  last_seen timestamptz not null default now(),
  primary key (site_id, visitor_id)
);

create index if not exists visitor_presence_expiry on visitor_presence (last_seen);

create table if not exists mcp_key (
  id text primary key,
  user_id text not null references "user"(id) on delete cascade,
  secret_hash text not null unique,
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  window_requests integer not null default 0
);

create index if not exists mcp_key_user on mcp_key (user_id);
