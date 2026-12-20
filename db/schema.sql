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
  type text not null check (type in ('pageview', 'engagement')),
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
  engaged_ms integer
);

create index if not exists event_site_ts on event (site_id, ts);
