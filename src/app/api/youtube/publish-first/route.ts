import { originFrom } from "../../../../lib/origin";
import { allowSameOriginWrite, requireViewer } from "../../../../lib/guard";
import { publishFirstShorts, recordError } from "../../../../lib/youtube";

export const maxDuration = 120;
export const runtime = "nodejs";

export async function POST(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  if (!allowSameOriginWrite(request)) {
    return new Response("Forbidden", { status: 403, headers: { "content-type": "text/plain; charset=utf-8" } });
  }
  const wantsJson = (request.headers.get("accept") ?? "").includes("application/json");
  let topic = "";
  const contentType = request.headers.get("content-type") ?? "";
  try {
    if (contentType.includes("application/x-www-form-urlencoded") || contentType.includes("multipart/form-data")) {
      const form = await request.formData();
      topic = String(form.get("topic") ?? "").trim();
    }
  } catch {
    topic = "";
  }
  try {
    const result = await publishFirstShorts(topic || undefined);
    if (wantsJson) {
      return Response.json({ ok: true, videos: result.videos, done: result.done });
    }
    const origin = originFrom(request) || "https://simply-how.apps.grok.bot";
    const next = new URL("/", origin);
    next.searchParams.set("uploaded", "1");
    next.searchParams.set("count", String(result.videos.length));
    return Response.redirect(next, 303);
  } catch (error) {
    const message = error instanceof Error ? error.message : "upload failed";
    await recordError(message);
    if (wantsJson) {
      return Response.json({ ok: false, error: message.slice(0, 240) }, { status: 502 });
    }
    const origin = originFrom(request) || "https://simply-how.apps.grok.bot";
    const next = new URL("/", origin);
    next.searchParams.set("uploaded", "fail");
    if (message.includes("first-shorts-missing")) next.searchParams.set("why", "file");
    else if (message.includes("refresh") || message.includes("not connected")) next.searchParams.set("why", "token");
    else next.searchParams.set("why", "youtube");
    return Response.redirect(next, 303);
  }
}
