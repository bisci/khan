import { sql } from "../../../../lib/db";

function originFrom(request: Request): string {
  const referer = request.headers.get("referer");
  if (referer) {
    try {
      return new URL(referer).origin;
    } catch {
      /* ignore */
    }
  }
  return new URL(request.url).origin;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const err = url.searchParams.get("error");
  if (err) {
    return new Response("YouTube connect was cancelled.", {
      status: 400,
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  }
  const code = url.searchParams.get("code") ?? "";
  const state = url.searchParams.get("state") ?? "";
  const rows = await sql<{ oauth_state: string; oauth_redirect: string }>(
    "select oauth_state, oauth_redirect from youtube_oauth where id = 1",
  );
  if (!code || !state || state !== rows[0]?.oauth_state) {
    return new Response("Invalid OAuth state.", { status: 400, headers: { "content-type": "text/plain; charset=utf-8" } });
  }
  const clientId = process.env.YOUTUBE_CLIENT_ID?.trim() ?? "";
  const clientSecret = process.env.YOUTUBE_CLIENT_SECRET?.trim() ?? "";
  if (!clientId || !clientSecret) {
    return new Response("Missing Google client keys.", { status: 503, headers: { "content-type": "text/plain; charset=utf-8" } });
  }
  const redirectUri = rows[0]?.oauth_redirect || `${originFrom(request)}/api/youtube/callback`;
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
    return new Response("Google did not accept the OAuth code. Check the authorized redirect URI.", {
      status: 502,
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  }
  const payload = (await tokenRes.json()) as { refresh_token?: string; access_token?: string };
  const refresh = payload.refresh_token ?? "";
  if (!refresh) {
    return new Response("No refresh token returned. Remove the app from your Google account and connect again.", {
      status: 502,
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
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
  return Response.redirect(new URL("/", originFrom(request)), 302);
}
