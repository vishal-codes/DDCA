import { loadPlateGeometry } from "@/lib/data/plate-geometry-server";

export async function GET(request: Request) {
  try {
    const data = await loadPlateGeometry(AbortSignal.any([request.signal, AbortSignal.timeout(25000)]));
    return Response.json(data, { headers: { "Cache-Control": "public, max-age=86400" } });
  } catch {
    return Response.json({ error: "USGS boundary lines are unavailable." }, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}
