import { sql } from "../lib/db";

export const dynamic = "force-dynamic";

export default async function Home() {
  const clientIdSet = Boolean(process.env.YOUTUBE_CLIENT_ID?.trim());
  const clientSecretSet = Boolean(process.env.YOUTUBE_CLIENT_SECRET?.trim());
  const rows = await sql<{ refresh_token_present: boolean; channel_title: string }>(
    "select refresh_token_present, channel_title from youtube_oauth where id = 1",
  );
  const connected = Boolean(rows[0]?.refresh_token_present);
  const channel = rows[0]?.channel_title || "";

  return (
    <main>
      <div className="brand">Ai Automation</div>
      <h1>Channel studio</h1>
      <p>
        English how-it-works Shorts for <code>@AiAutomation-r2v</code>, two per day, twelve hours
        apart. No host on camera. When you connect, use the Google account that owns this channel.
      </p>

      <div className="card">
        <p className="status">
          Google client:{" "}
          <span className={clientIdSet && clientSecretSet ? "ok" : "wait"}>
            {clientIdSet && clientSecretSet ? "keys bound" : "add keys in App Secrets"}
          </span>
        </p>
        <p className="status">
          YouTube:{" "}
          <span className={connected ? "ok" : "wait"}>
            {connected ? `connected${channel ? ` (${channel})` : ""}` : "not connected yet"}
          </span>
        </p>
        <p>
          Create an OAuth client in Google Cloud (YouTube Data API v3). Bind{" "}
          <code>YOUTUBE_CLIENT_ID</code> and <code>YOUTUBE_CLIENT_SECRET</code>. Then connect. Never
          paste keys into chat.
        </p>
        <form action="/api/youtube/connect" method="post">
          <button type="submit" className="button">
            Connect YouTube
          </button>
        </form>
      </div>

      <div className="card">
        <p className="status">Cadence</p>
        <ul>
          <li>Today: How a ballpoint pen works now, How a zipper works twelve hours later.</li>
          <li>Every day after: two Shorts, 8:00 and 20:00 America/New York.</li>
          <li>Topics rotate: pens, zippers, planes, bikes, popcorn — not a car channel.</li>
        </ul>
      </div>
    </main>
  );
}
