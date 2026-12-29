create table if not exists youtube_oauth (
  id integer primary key,
  refresh_token_present boolean not null default false,
  connected_at timestamptz,
  channel_title text not null default '',
  oauth_state text not null default '',
  oauth_redirect text not null default '',
  updated_at timestamptz not null default now()
);

create table if not exists youtube_secrets (
  id integer primary key,
  refresh_token text not null default '',
  updated_at timestamptz not null default now()
);

insert into youtube_oauth (id, refresh_token_present) values (1, false)
  on conflict (id) do nothing;
insert into youtube_secrets (id, refresh_token) values (1, '')
  on conflict (id) do nothing;
