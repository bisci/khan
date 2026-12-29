import { sql } from "../../../../lib/db";
import { requireViewer } from "../../../../lib/guard";

export async function GET(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  const url = new URL(request.url);
  if (url.searchParams.get("error")) {
    return new Response("TikTok connect was cancelled.", { status: 400 });
  }
  const code = url.searchParams.get("code") ?? "";
  const state = url.searchParams.get("state") ?? "";
  const rows = await sql<{ oauth_state: string; oauth_redirect: string }>(
    "select oauth_state, oauth_redirect from social_oauth where platform = 'tiktok'",
  );
  if (!code || !state || state !== rows[0]?.oauth_state) {
    return new Response("Invalid OAuth state.", { status: 400 });
  }
  const clientKey = process.env.TIKTOK_CLIENT_KEY?.trim() ?? "";
  const clientSecret = process.env.TIKTOK_CLIENT_SECRET?.trim() ?? "";
  const redirectUri = rows[0]?.oauth_redirect ?? "";
  if (!clientKey || !clientSecret || !redirectUri) {
    return new Response("TikTok is not set up on this studio yet.", { status: 503 });
  }
  const tokenRes = await fetch("https://open.tiktokapis.com/v2/oauth/token/", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_key: clientKey,
      client_secret: clientSecret,
      code,
      grant_type: "authorization_code",
      redirect_uri: redirectUri,
    }),
  });
  if (!tokenRes.ok) return new Response("TikTok did not accept the code.", { status: 502 });
  const payload = (await tokenRes.json()) as {
    access_token?: string;
    refresh_token?: string;
    open_id?: string;
  };
  const access = payload.access_token ?? "";
  const refresh = payload.refresh_token ?? "";
  if (!access) return new Response("No TikTok token.", { status: 502 });

  let label = payload.open_id ?? "TikTok";
  const me = await fetch(
    "https://open.tiktokapis.com/v2/user/info/?fields=display_name,username",
    { headers: { authorization: `Bearer ${access}` } },
  );
  if (me.ok) {
    const body = (await me.json()) as {
      data?: { user?: { display_name?: string; username?: string } };
    };
    label = body.data?.user?.username || body.data?.user?.display_name || label;
  }
  await sql(
    "update social_secrets set access_token = $1, refresh_token = $2, updated_at = now() where platform = 'tiktok'",
    [access, refresh],
  );
  await sql(
    "update social_oauth set connected = true, account_label = $1, oauth_state = '', connected_at = now(), updated_at = now() where platform = 'tiktok'",
    [label],
  );
  return Response.redirect(new URL("/", new URL(redirectUri).origin), 302);
}
