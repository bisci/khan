import { originFrom } from "../../../../lib/origin";
import { allowSameOriginWrite, requireViewer } from "../../../../lib/guard";
import { publishFirstShorts } from "../../../../lib/youtube";

export const maxDuration = 120;

export async function POST(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  if (!allowSameOriginWrite(request)) {
    return new Response("Forbidden", { status: 403, headers: { "content-type": "text/plain; charset=utf-8" } });
  }
  const origin = originFrom(request) || "https://simply-how.apps.grok.bot";
  const next = new URL("/", origin);
  try {
    const result = await publishFirstShorts();
    next.searchParams.set("uploaded", "1");
    next.searchParams.set("count", String(result.videos.length));
  } catch (error) {
    next.searchParams.set("uploaded", "fail");
    const message = error instanceof Error ? error.message : "";
    if (message.includes("first-shorts-missing")) next.searchParams.set("why", "file");
    else if (message.includes("refresh") || message.includes("not connected")) next.searchParams.set("why", "token");
    else next.searchParams.set("why", "youtube");
  }
  return Response.redirect(next, 303);
}
