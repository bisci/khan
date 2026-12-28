import { originFrom } from "../../../../lib/origin";
import { allowSameOriginWrite, requireViewer } from "../../../../lib/guard";
import { optimizeConnectedChannel } from "../../../../lib/youtube";

export async function POST(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  if (!allowSameOriginWrite(request)) {
    return new Response("Forbidden", { status: 403, headers: { "content-type": "text/plain; charset=utf-8" } });
  }
  const origin = originFrom(request) || "https://simply-how.apps.grok.bot";
  const next = new URL("/", origin);
  try {
    const result = await optimizeConnectedChannel();
    next.searchParams.set("optimized", "1");
    if (result.title) next.searchParams.set("channel", result.title);
  } catch {
    next.searchParams.set("optimized", "fail");
  }
  return Response.redirect(next, 303);
}
