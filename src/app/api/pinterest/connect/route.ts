import { randomBytes } from "node:crypto";
import { sql } from "../../../../lib/db";
import { allowSameOriginWrite, requireViewer } from "../../../../lib/guard";
import { originFrom } from "../../../../lib/origin";

const SCOPES = ["boards:read", "pins:read", "pins:write", "user_accounts:read"].join(",");

export async function POST(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  if (!allowSameOriginWrite(request)) {
    return new Response("Forbidden", { status: 403 });
  }
  const appId = process.env.PINTEREST_APP_ID?.trim() ?? "";
  if (!appId) {
    return new Response("Pinterest is not set up on this studio yet.", { status: 503 });
  }
  const origin = originFrom(request);
  if (!origin) return new Response("Missing origin", { status: 400 });
  const state = randomBytes(16).toString("hex");
  const redirectUri = `${origin}/api/pinterest/callback`;
  await sql(
    "update social_oauth set oauth_state = $1, oauth_redirect = $2, updated_at = now() where platform = 'pinterest'",
    [state, redirectUri],
  );
  const url = new URL("https://www.pinterest.com/oauth/");
  url.searchParams.set("client_id", appId);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", SCOPES);
  url.searchParams.set("state", state);
  return Response.redirect(url.toString(), 302);
}
