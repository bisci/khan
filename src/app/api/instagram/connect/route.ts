import { randomBytes } from "node:crypto";
import { sql } from "../../../../lib/db";
import { allowSameOriginWrite, requireViewer } from "../../../../lib/guard";
import { originFrom } from "../../../../lib/origin";

const SCOPES = [
  "pages_show_list",
  "pages_read_engagement",
  "instagram_basic",
  "instagram_content_publish",
  "business_management",
].join(",");

export async function POST(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  if (!allowSameOriginWrite(request)) {
    return new Response("Forbidden", { status: 403 });
  }
  const appId = process.env.FACEBOOK_APP_ID?.trim() ?? "";
  if (!appId) {
    return new Response("Instagram uses the Facebook app. It is not set up on this studio yet.", {
      status: 503,
    });
  }
  const origin = originFrom(request);
  if (!origin) return new Response("Missing origin", { status: 400 });
  const state = randomBytes(16).toString("hex");
  const redirectUri = `${origin}/api/instagram/callback`;
  await sql(
    "update social_oauth set oauth_state = $1, oauth_redirect = $2, updated_at = now() where platform = 'instagram'",
    [state, redirectUri],
  );
  const url = new URL("https://www.facebook.com/v21.0/dialog/oauth");
  url.searchParams.set("client_id", appId);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("state", state);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", SCOPES);
  return Response.redirect(url.toString(), 302);
}
