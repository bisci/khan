alter table youtube_oauth add column if not exists last_error text not null default '';
