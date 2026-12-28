insert into social_oauth (platform) values ('pinterest')
  on conflict (platform) do nothing;
insert into social_secrets (platform) values ('pinterest')
  on conflict (platform) do nothing;
