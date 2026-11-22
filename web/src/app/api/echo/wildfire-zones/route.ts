import { fetchWildfireZonePage, wildfireZoneSourceUrl } from "@/lib/data/wildfire-zone-server";

export const runtime = "nodejs";

export async function GET(request: Request) {
  let sourceUrl: string;
  try {
    sourceUrl = wildfireZoneSourceUrl(new URL(request.url).searchParams);
  } catch {
    return Response.json({ error: "CAL FIRE viewport is invalid or too large. Zoom in and retry zones." }, { status: 400 });
  }
  try {
    const body = await fetchWildfireZonePage(sourceUrl, AbortSignal.any([request.signal, AbortSignal.timeout(30000)]));
    return Response.json(body, { headers: { "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400" } });
  } catch (error) {
    const timedOut = error instanceof Error && error.name === "TimeoutError";
    const message = timedOut ? "CAL FIRE took too long to respond. Retry zones."
      : error instanceof Error && error.message.startsWith("CAL FIRE") ? error.message
      : "CAL FIRE could not be reached. Retry zones.";
    console.warn("CAL FIRE geometry request failed", { name: error instanceof Error ? error.name : "UnknownError", message, timedOut });
    return Response.json({ error: message }, { status: timedOut ? 504 : 502, headers: { "Cache-Control": "no-store" } });
  }
}
