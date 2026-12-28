import { randomBytes } from "node:crypto";
import { sql } from "../../../../lib/db";
import { allowSameOriginWrite, requireViewer } from "../../../../lib/guard";
import { originFrom } from "../../../../lib/origin";

const SCOPES = ["user.info.basic", "video.upload", "video.publish"].join(",");

export async function POST(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  if (!allowSameOriginWrite(request)) {
    return new Response("Forbidden", { status: 403 });
  }
  const clientKey = process.env.TIKTOK_CLIENT_KEY?.trim() ?? "";
  if (!clientKey) {
    return new Response("TikTok is not set up on this studio yet.", { status: 503 });
  }
  const origin = originFrom(request);
  if (!origin) return new Response("Missing origin", { status: 400 });
  const state = randomBytes(16).toString("hex");
  const redirectUri = `${origin}/api/tiktok/callback`;
  await sql(
    "update social_oauth set oauth_state = $1, oauth_redirect = $2, updated_at = now() where platform = 'tiktok'",
    [state, redirectUri],
  );
  const url = new URL("https://www.tiktok.com/v2/auth/authorize/");
  url.searchParams.set("client_key", clientKey);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", SCOPES);
  url.searchParams.set("state", state);
  return Response.redirect(url.toString(), 302);
}
