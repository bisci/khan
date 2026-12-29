import { sql } from "../../../../lib/db";
import { requireViewer } from "../../../../lib/guard";

async function graph(path: string, token: string) {
  const url = new URL(`https://graph.facebook.com/v21.0/${path}`);
  url.searchParams.set("access_token", token);
  const res = await fetch(url);
  return res.json() as Promise<Record<string, unknown>>;
}

export async function GET(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  const url = new URL(request.url);
  if (url.searchParams.get("error")) {
    return new Response("Facebook connect was cancelled.", { status: 400 });
  }
  const code = url.searchParams.get("code") ?? "";
  const state = url.searchParams.get("state") ?? "";
  const rows = await sql<{ oauth_state: string; oauth_redirect: string }>(
    "select oauth_state, oauth_redirect from social_oauth where platform = 'facebook'",
  );
  if (!code || !state || state !== rows[0]?.oauth_state) {
    return new Response("Invalid OAuth state.", { status: 400 });
  }
  const appId = process.env.FACEBOOK_APP_ID?.trim() ?? "";
  const appSecret = process.env.FACEBOOK_APP_SECRET?.trim() ?? "";
  const redirectUri = rows[0]?.oauth_redirect ?? "";
  if (!appId || !appSecret || !redirectUri) {
    return new Response("Facebook is not set up on this studio yet.", { status: 503 });
  }
  const tokenUrl = new URL("https://graph.facebook.com/v21.0/oauth/access_token");
  tokenUrl.searchParams.set("client_id", appId);
  tokenUrl.searchParams.set("redirect_uri", redirectUri);
  tokenUrl.searchParams.set("client_secret", appSecret);
  tokenUrl.searchParams.set("code", code);
  const shortRes = await fetch(tokenUrl);
  if (!shortRes.ok) return new Response("Facebook did not accept the code.", { status: 502 });
  const short = (await shortRes.json()) as { access_token?: string };
  const userToken = short.access_token ?? "";
  if (!userToken) return new Response("No Facebook token.", { status: 502 });

  const longUrl = new URL("https://graph.facebook.com/v21.0/oauth/access_token");
  longUrl.searchParams.set("grant_type", "fb_exchange_token");
  longUrl.searchParams.set("client_id", appId);
  longUrl.searchParams.set("client_secret", appSecret);
  longUrl.searchParams.set("fb_exchange_token", userToken);
  const longRes = await fetch(longUrl);
  const long = (await longRes.json()) as { access_token?: string };
  const longToken = long.access_token || userToken;

  const accounts = (await graph("me/accounts", longToken)) as {
    data?: { id?: string; name?: string; access_token?: string }[];
  };
  const page = accounts.data?.[0];
  if (!page?.id || !page.access_token) {
    return new Response("No Facebook Page found on this account.", { status: 400 });
  }
  await sql(
    "update social_secrets set access_token = $1, page_token = $2, updated_at = now() where platform = 'facebook'",
    [longToken, page.access_token],
  );
  await sql(
    "update social_oauth set connected = true, account_label = $1, page_id = $2, oauth_state = '', connected_at = now(), updated_at = now() where platform = 'facebook'",
    [page.name ?? page.id, page.id],
  );
  const home = new URL(redirectUri).origin;
  return Response.redirect(new URL("/", home), 302);
}
