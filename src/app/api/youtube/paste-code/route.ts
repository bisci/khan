import { sql } from "../../../../lib/db";
import { allowSameOriginWrite, requireViewer } from "../../../../lib/guard";

export async function POST(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  if (!allowSameOriginWrite(request)) {
    return new Response("Forbidden", { status: 403 });
  }
  const form = await request.formData();
  const raw = String(form.get("code") ?? "").trim();
  let code = raw;
  try {
    if (raw.includes("code=")) {
      code = new URL(raw).searchParams.get("code") ?? raw;
    }
  } catch {
    const match = /code=([^&]+)/.exec(raw);
    if (match) code = decodeURIComponent(match[1]);
  }
  if (!code) {
    return new Response("Paste the code or the full address bar URL.", { status: 400 });
  }
  const clientId = process.env.YOUTUBE_CLIENT_ID?.trim() ?? "";
  const clientSecret = process.env.YOUTUBE_CLIENT_SECRET?.trim() ?? "";
  const rows = await sql<{ oauth_redirect: string }>("select oauth_redirect from youtube_oauth where id = 1");
  const redirectUri = rows[0]?.oauth_redirect || "http://127.0.0.1";
  if (!clientId || !clientSecret) {
    return new Response("YouTube keys are not set yet.", { status: 503 });
  }
  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
  });
  if (!tokenRes.ok) {
    return new Response("Google did not accept that code. Try Connect YouTube again.", { status: 502 });
  }
  const payload = (await tokenRes.json()) as { refresh_token?: string; access_token?: string };
  const refresh = payload.refresh_token ?? "";
  if (!refresh) {
    return new Response("No refresh token. Create a Desktop OAuth client and try again.", { status: 502 });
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
  await sql("update youtube_secrets set refresh_token = $1, updated_at = now() where id = 1", [refresh]);
  await sql(
    "update youtube_oauth set refresh_token_present = true, connected_at = now(), channel_title = $1, oauth_state = '', updated_at = now() where id = 1",
    [channelTitle],
  );
  const origin = request.headers.get("origin");
  if (origin && origin !== "null") {
    return Response.redirect(new URL("/", origin), 303);
  }
  return Response.redirect("/", 303);
}
