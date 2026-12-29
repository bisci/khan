import { sql } from "../../../../lib/db";
import { allowSameOriginWrite, requireViewer } from "../../../../lib/guard";
import { originFrom } from "../../../../lib/origin";

const SCOPES = [
  "https://www.googleapis.com/auth/youtube.upload",
  "https://www.googleapis.com/auth/youtube",
  "https://www.googleapis.com/auth/youtube.force-ssl",
].join(" ");

export async function POST(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  if (!allowSameOriginWrite(request)) {
    return new Response("Forbidden", { status: 403, headers: { "content-type": "text/plain; charset=utf-8" } });
  }

  const origin = originFrom(request);
  const clientId = process.env.YOUTUBE_CLIENT_ID?.trim() ?? "";
  if (!clientId) {
    const home = origin || "https://simply-how.apps.grok.bot";
    return Response.redirect(new URL("/?need=youtube", home), 303);
  }
  if (!origin) {
    return new Response("Missing origin", { status: 400 });
  }

  const device = await fetch("https://oauth2.googleapis.com/device/code", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: clientId, scope: SCOPES }),
  });
  if (device.ok) {
    const body = (await device.json()) as {
      device_code?: string;
      user_code?: string;
      verification_url?: string;
    };
    if (body.device_code && body.user_code) {
      await sql(
        "update youtube_oauth set oauth_state = $1, oauth_redirect = $2, updated_at = now() where id = 1",
        [body.device_code, body.verification_url || "https://www.google.com/device"],
      );
      const next = new URL("/youtube-connect", origin);
      next.searchParams.set("user", body.user_code);
      next.searchParams.set("verify", body.verification_url || "https://www.google.com/device");
      return Response.redirect(next, 303);
    }
  }

  const loopback = "http://127.0.0.1";
  await sql(
    "update youtube_oauth set oauth_state = $1, oauth_redirect = $2, updated_at = now() where id = 1",
    ["loopback", loopback],
  );
  const next = new URL("/youtube-connect", origin);
  next.searchParams.set("mode", "paste");
  return Response.redirect(next, 303);
}
