# Ai Automation

English how-it-works YouTube Shorts for [@AiAutomation-r2v](https://www.youtube.com/@AiAutomation-r2v). Two videos every day, twelve hours apart. Calm explainers for kids and grandparents — pens, zippers, planes, bikes, not a car channel.

## Factory

```bash
pip install -r requirements.txt
python -m pipeline.run render --topic ballpoint-pen --slot morning
python -m pipeline.run today          # both of today's videos; uploads if OAuth env is set
python -m pipeline.run daily --slot morning
```

Outputs land in `output/` (gitignored).

## YouTube (one-time)

1. Google Cloud → enable **YouTube Data API v3** → OAuth client.
2. Bind `YOUTUBE_CLIENT_ID` and `YOUTUBE_CLIENT_SECRET` in [App Secrets](https://cursor.com/dashboard/apps/security/secrets). Never paste them in chat.
3. Open the studio app → Connect YouTube, Facebook Page, Instagram, TikTok, and Pinterest.
4. Bind studio app keys (never paste them in chat): `FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET`, `TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET`, `PINTEREST_APP_ID`, `PINTEREST_APP_SECRET`.
5. For GitHub Actions, add the matching tokens as repository secrets after you connect.

Cadence: 08:00 and 20:00 America/New_York.
