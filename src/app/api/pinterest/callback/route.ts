import { sql } from "../../../../lib/db";
import { requireViewer } from "../../../../lib/guard";

export async function GET(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  const url = new URL(request.url);
  if (url.searchParams.get("error")) {
    return new Response("Pinterest connect was cancelled.", { status: 400 });
  }
  const code = url.searchParams.get("code") ?? "";
  const state = url.searchParams.get("state") ?? "";
  const rows = await sql<{ oauth_state: string; oauth_redirect: string }>(
    "select oauth_state, oauth_redirect from social_oauth where platform = 'pinterest'",
  );
  if (!code || !state || state !== rows[0]?.oauth_state) {
    return new Response("Invalid OAuth state.", { status: 400 });
  }
  const appId = process.env.PINTEREST_APP_ID?.trim() ?? "";
  const appSecret = process.env.PINTEREST_APP_SECRET?.trim() ?? "";
  const redirectUri = rows[0]?.oauth_redirect ?? "";
  if (!appId || !appSecret || !redirectUri) {
    return new Response("Pinterest is not set up on this studio yet.", { status: 503 });
  }
  const basic = Buffer.from(`${appId}:${appSecret}`).toString("base64");
  const tokenRes = await fetch("https://api.pinterest.com/v5/oauth/token", {
    method: "POST",
    headers: {
      authorization: `Basic ${basic}`,
      "content-type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri,
    }),
  });
  if (!tokenRes.ok) return new Response("Pinterest did not accept the code.", { status: 502 });
  const payload = (await tokenRes.json()) as { access_token?: string; refresh_token?: string };
  const access = payload.access_token ?? "";
  const refresh = payload.refresh_token ?? "";
  if (!access) return new Response("No Pinterest token.", { status: 502 });

  let label = "Pinterest";
  const me = await fetch("https://api.pinterest.com/v5/user_account", {
    headers: { authorization: `Bearer ${access}` },
  });
  if (me.ok) {
    const body = (await me.json()) as { username?: string; business_name?: string };
    label = body.username || body.business_name || label;
  }
  let boardId = "";
  const boards = await fetch("https://api.pinterest.com/v5/boards?page_size=1", {
    headers: { authorization: `Bearer ${access}` },
  });
  if (boards.ok) {
    const body = (await boards.json()) as { items?: { id?: string; name?: string }[] };
    const board = body.items?.[0];
    boardId = board?.id ?? "";
    if (board?.name) label = `${label} / ${board.name}`;
  }
  await sql(
    "update social_secrets set access_token = $1, refresh_token = $2, updated_at = now() where platform = 'pinterest'",
    [access, refresh],
  );
  await sql(
    "update social_oauth set connected = true, account_label = $1, page_id = $2, oauth_state = '', connected_at = now(), updated_at = now() where platform = 'pinterest'",
    [label, boardId],
  );
  return Response.redirect(new URL("/", new URL(redirectUri).origin), 302);
}
