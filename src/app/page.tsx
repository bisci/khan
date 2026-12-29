import { AutoFirstRun } from "./auto-first-run";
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
  searchParams: Promise<{ need?: string; optimized?: string; channel?: string; uploaded?: string; why?: string }>;
}) {
  const q = await searchParams;
  const need = q.need;
  const optimized = q.optimized;
  const optimizedChannel = q.channel;
  const uploaded = q.uploaded;
  const why = q.why;
  const ytKeys = Boolean(process.env.YOUTUBE_CLIENT_ID?.trim() && process.env.YOUTUBE_CLIENT_SECRET?.trim());
  const fbKeys = Boolean(process.env.FACEBOOK_APP_ID?.trim() && process.env.FACEBOOK_APP_SECRET?.trim());
  const ttKeys = Boolean(process.env.TIKTOK_CLIENT_KEY?.trim() && process.env.TIKTOK_CLIENT_SECRET?.trim());
  const pinKeys = Boolean(process.env.PINTEREST_APP_ID?.trim() && process.env.PINTEREST_APP_SECRET?.trim());
  const yt = await sql<{ refresh_token_present: boolean; channel_title: string; last_error?: string }>(
    "select refresh_token_present, channel_title, last_error from youtube_oauth where id = 1",
  ).catch(async () =>
    sql<{ refresh_token_present: boolean; channel_title: string }>(
      "select refresh_token_present, channel_title from youtube_oauth where id = 1",
    ),
  );
  const posted = await sql<{ topic_id: string; video_id: string; title: string }>(
    "select topic_id, video_id, title from youtube_uploads order by uploaded_at asc",
  ).catch(() => [] as { topic_id: string; video_id: string; title: string }[]);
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
            Google <code>apps.grok.bot</code> ko Web redirect ke tor par accept nahi karta. Is
            form par Application type <strong>Desktop app</strong> choose karo — redirect URI
            mat bharo. Create ke baad Client ID aur Secret{" "}
            <a href="https://cursor.com/dashboard/apps/security/secrets" style={{ color: "var(--gold)" }}>
              App Secrets
            </a>{" "}
            mein daalo (chat mein nahi).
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
        <AutoFirstRun run={Boolean(ytOn && posted.length === 0)} />
        {ytOn ? (
          <form action="/api/youtube/publish-first" method="post" style={{ marginTop: 12 }}>
            <input type="hidden" name="topic" value="ballpoint-pen" />
            <button type="submit" className="button">
              Upload one Short (pen)
            </button>
          </form>
        ) : null}
        {optimized === "1" ? (
          <p className="ok">
            Channel About, English language, and playlists updated
            {optimizedChannel ? ` on ${optimizedChannel}` : ""}. No fake views — YouTube
            earning starts only after Partner Program (about 1,000 subscribers and 10 million
            valid Shorts views in 90 days, and a clean channel).
          </p>
        ) : null}
        {optimized === "fail" ? (
          <p className="wait">Optimize failed. Connect YouTube again, then retry.</p>
        ) : null}
        {uploaded === "1" ? (
          <p className="ok">Pehli Short (pen) YouTube par hai. Baqi Shorts baad mein.</p>
        ) : null}
        {"last_error" in (yt[0] ?? {}) && (yt[0] as { last_error?: string }).last_error ? (
          <p className="wait">Last error: {(yt[0] as { last_error?: string }).last_error}</p>
        ) : null}
        {uploaded === "fail" ? (
          <p className="wait">
            {why === "file"
              ? "Server ko video file nahi mili. Upload first Shorts dubara dabao."
              : why === "token"
                ? "YouTube token expired. Connect YouTube ek baar phir, phir Upload first Shorts."
                : "YouTube ne upload reject kiya. Neeche last error padho, phir Upload first Shorts dabao."}
          </p>
        ) : null}
        {posted.length > 0 ? (
          <ul>
            {posted.map((row) => (
              <li key={row.topic_id}>
                <a href={`https://youtube.com/shorts/${row.video_id}`} style={{ color: "var(--gold)" }}>
                  {row.title}
                </a>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      <div className="card">
        <p className="status">Strikes aur earning</p>
        <ul>
          <li>Original scripts only. No copied videos, clips, or copyrighted music.</li>
          <li>Every Short discloses AI-assisted pictures and voice. Not marked Made for Kids.</li>
          <li>Two Shorts a day, 12 hours apart — no spam floods.</li>
          <li>
            YouTube does not pay until the channel qualifies for the YouTube Partner Program.
            Watch time and views must be real. We do not buy views or engagement.
          </li>
        </ul>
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
