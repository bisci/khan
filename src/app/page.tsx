import { sql } from "../lib/db";

export const dynamic = "force-dynamic";

type SocialRow = {
  platform: string;
  connected: boolean;
  account_label: string;
};

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ need?: string }>;
}) {
  const need = (await searchParams).need;
  const ytKeys = Boolean(process.env.YOUTUBE_CLIENT_ID?.trim() && process.env.YOUTUBE_CLIENT_SECRET?.trim());
  const fbKeys = Boolean(process.env.FACEBOOK_APP_ID?.trim() && process.env.FACEBOOK_APP_SECRET?.trim());
  const ttKeys = Boolean(process.env.TIKTOK_CLIENT_KEY?.trim() && process.env.TIKTOK_CLIENT_SECRET?.trim());
  const pinKeys = Boolean(process.env.PINTEREST_APP_ID?.trim() && process.env.PINTEREST_APP_SECRET?.trim());
  const yt = await sql<{ refresh_token_present: boolean; channel_title: string }>(
    "select refresh_token_present, channel_title from youtube_oauth where id = 1",
  );
  const social = await sql<SocialRow>("select platform, connected, account_label from social_oauth");
  const byPlatform = Object.fromEntries(social.map((row) => [row.platform, row]));
  const ytOn = Boolean(yt[0]?.refresh_token_present);
  const fb = byPlatform.facebook;
  const ig = byPlatform.instagram;
  const tk = byPlatform.tiktok;
  const pin = byPlatform.pinterest;

  return (
    <main>
      <div className="brand">Ai Automation</div>
      <h1>Channel studio</h1>
      <p>
        English how-it-works Shorts for <code>@AiAutomation-r2v</code>, two per day, twelve hours
        apart. The same video goes to YouTube, a Facebook Page, Instagram, TikTok, and Pinterest
        when each is connected. Sign in with the account that owns that destination. Never paste
        keys into chat.
      </p>

      {need === "youtube" || !ytKeys ? (
        <div className="card warn">
          <p className="status">YouTube Connect pehle keys maangta hai</p>
          <p>
            Ye button Google login nahi hai. Pehle Google Cloud se Client ID aur Secret{" "}
            <a href="https://cursor.com/dashboard/apps/security/secrets" style={{ color: "var(--gold)" }}>
              App Secrets
            </a>{" "}
            mein daalo — chat mein nahi. Redirect URI:{" "}
            <code>https://simply-how.apps.grok.bot/api/youtube/callback</code>
          </p>
          <p>
            Steps:{" "}
            <a href="https://console.cloud.google.com/" style={{ color: "var(--gold)" }}>
              Google Cloud Console
            </a>{" "}
            → project → enable YouTube Data API v3 → Credentials → OAuth client (Web) → yeh
            redirect URI add karo → Client ID + Secret ko App Secrets form mein save karo → phir
            yahan wapas Connect YouTube.
          </p>
        </div>
      ) : null}

      <div className="card">
        <p className="status">
          YouTube:{" "}
          <span className={ytOn ? "ok" : "wait"}>
            {ytOn ? `connected${yt[0]?.channel_title ? ` (${yt[0].channel_title})` : ""}` : "not connected"}
          </span>
          {" · "}
          <span className={ytKeys ? "ok" : "wait"}>{ytKeys ? "app keys bound" : "add keys in App Secrets"}</span>
        </p>
        <form action="/api/youtube/connect" method="post">
          <button type="submit" className="button" disabled={!ytKeys}>
            Connect YouTube
          </button>
        </form>
      </div>

      <div className="card">
        <p className="status">
          Facebook Page:{" "}
          <span className={fb?.connected ? "ok" : "wait"}>
            {fb?.connected ? `connected${fb.account_label ? ` (${fb.account_label})` : ""}` : "not connected"}
          </span>
          {" · "}
          <span className={fbKeys ? "ok" : "wait"}>{fbKeys ? "app keys bound" : "add keys in App Secrets"}</span>
        </p>
        <form action="/api/facebook/connect" method="post">
          <button type="submit" className="button" disabled={!fbKeys}>
            Connect Facebook Page
          </button>
        </form>
      </div>

      <div className="card">
        <p className="status">
          Instagram:{" "}
          <span className={ig?.connected ? "ok" : "wait"}>
            {ig?.connected ? `connected${ig.account_label ? ` (${ig.account_label})` : ""}` : "not connected"}
          </span>
          {" · "}
          <span className={fbKeys ? "ok" : "wait"}>{fbKeys ? "uses Facebook app keys" : "add Facebook keys in App Secrets"}</span>
        </p>
        <p>Needs a professional Instagram account linked to a Facebook Page.</p>
        <form action="/api/instagram/connect" method="post">
          <button type="submit" className="button" disabled={!fbKeys}>
            Connect Instagram
          </button>
        </form>
      </div>

      <div className="card">
        <p className="status">
          TikTok:{" "}
          <span className={tk?.connected ? "ok" : "wait"}>
            {tk?.connected ? `connected${tk.account_label ? ` (${tk.account_label})` : ""}` : "not connected"}
          </span>
          {" · "}
          <span className={ttKeys ? "ok" : "wait"}>{ttKeys ? "app keys bound" : "add keys in App Secrets"}</span>
        </p>
        <form action="/api/tiktok/connect" method="post">
          <button type="submit" className="button" disabled={!ttKeys}>
            Connect TikTok
          </button>
        </form>
      </div>

      <div className="card">
        <p className="status">
          Pinterest:{" "}
          <span className={pin?.connected ? "ok" : "wait"}>
            {pin?.connected ? `connected${pin.account_label ? ` (${pin.account_label})` : ""}` : "not connected"}
          </span>
          {" · "}
          <span className={pinKeys ? "ok" : "wait"}>{pinKeys ? "app keys bound" : "add keys in App Secrets"}</span>
        </p>
        <form action="/api/pinterest/connect" method="post">
          <button type="submit" className="button" disabled={!pinKeys}>
            Connect Pinterest
          </button>
        </form>
      </div>

      <div className="card">
        <p className="status">Cadence</p>
        <ul>
          <li>Today: How a ballpoint pen works now, How a zipper works twelve hours later.</li>
          <li>Every day after: two Shorts, 8:00 and 20:00 America/New York, on every connected app (YouTube, Facebook Page, Instagram, TikTok, Pinterest).</li>
          <li>Topics rotate: pens, zippers, planes, bikes, popcorn — not a car channel.</li>
        </ul>
      </div>
    </main>
  );
}
