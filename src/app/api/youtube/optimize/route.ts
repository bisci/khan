import { originFrom } from "../../../../lib/origin";
import { allowSameOriginWrite, requireViewer } from "../../../../lib/guard";
import { optimizeConnectedChannel, recordError } from "../../../../lib/youtube";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  if (!allowSameOriginWrite(request)) {
    return new Response("Forbidden", { status: 403, headers: { "content-type": "text/plain; charset=utf-8" } });
  }
  const wantsJson = (request.headers.get("accept") ?? "").includes("application/json");
  try {
    const result = await optimizeConnectedChannel();
    if (wantsJson) return Response.json({ ok: true, title: result.title });
    const origin = originFrom(request) || "https://simply-how.apps.grok.bot";
    const next = new URL("/", origin);
    next.searchParams.set("optimized", "1");
    if (result.title) next.searchParams.set("channel", result.title);
    return Response.redirect(next, 303);
  } catch (error) {
    const message = error instanceof Error ? error.message : "optimize failed";
    await recordError(message);
    if (wantsJson) return Response.json({ ok: false, error: message.slice(0, 240) }, { status: 502 });
    const origin = originFrom(request) || "https://simply-how.apps.grok.bot";
    const next = new URL("/", origin);
    next.searchParams.set("optimized", "fail");
    return Response.redirect(next, 303);
  }
}
