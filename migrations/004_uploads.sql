create table if not exists youtube_uploads (
  topic_id text primary key,
  video_id text not null default '',
  title text not null default '',
  uploaded_at timestamptz not null default now()
);
