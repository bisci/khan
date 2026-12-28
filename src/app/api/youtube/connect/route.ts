import { randomBytes } from "node:crypto";
import { sql } from "../../../../lib/db";
import { allowSameOriginWrite, requireViewer } from "../../../../lib/guard";

const SCOPES = [
  "https://www.googleapis.com/auth/youtube.upload",
  "https://www.googleapis.com/auth/youtube",
  "https://www.googleapis.com/auth/youtube.force-ssl",
].join(" ");

function originFrom(request: Request): string {
  const origin = request.headers.get("origin");
  if (origin && /^https?:\/\//i.test(origin) && origin !== "null") {
    return origin.replace(/\/$/, "");
  }
  const referer = request.headers.get("referer");
  if (referer) {
    try {
      return new URL(referer).origin;
    } catch {
      /* ignore */
    }
  }
  return "";
}

export async function POST(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  if (!allowSameOriginWrite(request)) {
    return new Response("Forbidden", { status: 403, headers: { "content-type": "text/plain; charset=utf-8" } });
  }

  const clientId = process.env.YOUTUBE_CLIENT_ID?.trim() ?? "";
  if (!clientId) {
    return new Response(
      "YouTube is not connected on this studio yet. You can still preview the channel plan on this page.",
      { status: 503, headers: { "content-type": "text/plain; charset=utf-8" } },
    );
  }
  const origin = originFrom(request);
  if (!origin) {
    return new Response("Missing origin", { status: 400, headers: { "content-type": "text/plain; charset=utf-8" } });
  }
  const state = randomBytes(16).toString("hex");
  const redirectUri = `${origin}/api/youtube/callback`;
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
