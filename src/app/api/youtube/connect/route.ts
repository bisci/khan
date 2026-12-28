import { randomBytes } from "node:crypto";
import { sql } from "../../../../lib/db";

const SCOPES = [
  "https://www.googleapis.com/auth/youtube.upload",
  "https://www.googleapis.com/auth/youtube",
  "https://www.googleapis.com/auth/youtube.force-ssl",
].join(" ");

function originFrom(request: Request): string {
  const origin = request.headers.get("origin");
  if (origin && /^https?:\/\//i.test(origin)) return origin.replace(/\/$/, "");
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
  const clientId = process.env.YOUTUBE_CLIENT_ID?.trim() ?? "";
  if (!clientId) {
    return new Response(
      "YOUTUBE_CLIENT_ID is not bound yet. Add it under App Secrets, then try Connect again.",
      { status: 503, headers: { "content-type": "text/plain; charset=utf-8" } },
    );
  }
  const state = randomBytes(16).toString("hex");
  const redirectUri = `${originFrom(request)}/api/youtube/callback`;
  await sql(
    "update youtube_oauth set oauth_state = $1, oauth_redirect = $2, updated_at = now() where id = 1",
    [state, redirectUri],
  );
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", SCOPES);
  url.searchParams.set("access_type", "offline");
  url.searchParams.set("prompt", "consent");
  url.searchParams.set("state", state);
  return Response.redirect(url.toString(), 302);
}
