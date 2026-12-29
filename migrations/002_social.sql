create table if not exists social_oauth (
  platform text primary key,
  connected boolean not null default false,
  account_label text not null default '',
  oauth_state text not null default '',
  oauth_redirect text not null default '',
  page_id text not null default '',
  ig_user_id text not null default '',
  connected_at timestamptz,
  updated_at timestamptz not null default now()
);

create table if not exists social_secrets (
  platform text primary key,
  access_token text not null default '',
  refresh_token text not null default '',
  page_token text not null default '',
  updated_at timestamptz not null default now()
);

insert into social_oauth (platform) values ('facebook'), ('instagram'), ('tiktok')
  on conflict (platform) do nothing;
insert into social_secrets (platform) values ('facebook'), ('instagram'), ('tiktok')
  on conflict (platform) do nothing;
