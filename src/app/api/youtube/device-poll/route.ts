import { sql } from "../../../../lib/db";
import { allowSameOriginWrite, requireViewer } from "../../../../lib/guard";

export async function POST(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  if (!allowSameOriginWrite(request)) {
    return new Response("Forbidden", { status: 403 });
  }
  const clientId = process.env.YOUTUBE_CLIENT_ID?.trim() ?? "";
  const clientSecret = process.env.YOUTUBE_CLIENT_SECRET?.trim() ?? "";
  const rows = await sql<{ oauth_state: string }>("select oauth_state from youtube_oauth where id = 1");
  const deviceCode = rows[0]?.oauth_state ?? "";
  if (!clientId || !clientSecret || !deviceCode || deviceCode === "loopback") {
    return Response.json({ status: "setup" }, { status: 400 });
  }
  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      device_code: deviceCode,
      grant_type: "urn:ietf:params:oauth:grant-type:device_code",
    }),
  });
  const payload = (await tokenRes.json()) as {
    error?: string;
    refresh_token?: string;
    access_token?: string;
  };
  if (payload.error === "authorization_pending" || payload.error === "slow_down") {
    return Response.json({ status: "pending" });
  }
  if (!tokenRes.ok || !payload.refresh_token) {
    return Response.json({ status: "error" }, { status: 400 });
  }
  let channelTitle = "";
  if (payload.access_token) {
    const ch = await fetch("https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true", {
      headers: { authorization: `Bearer ${payload.access_token}` },
    });
    if (ch.ok) {
      const body = (await ch.json()) as { items?: { snippet?: { title?: string } }[] };
      channelTitle = body.items?.[0]?.snippet?.title ?? "";
    }
  }
  await sql("update youtube_secrets set refresh_token = $1, updated_at = now() where id = 1", [payload.refresh_token]);
  await sql(
    "update youtube_oauth set refresh_token_present = true, connected_at = now(), channel_title = $1, oauth_state = '', updated_at = now() where id = 1",
    [channelTitle],
  );
  return Response.json({ status: "ok" });
}
