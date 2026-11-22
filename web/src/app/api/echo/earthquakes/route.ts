import { checkEarthquakeHistory } from "@/lib/data/earthquake-history-server";
import { validateEarthquakeHistoryFilters } from "@/lib/data/earthquake-history";
import { validateWildfirePoint } from "@/lib/data/wildfire";

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const checkedAt = new Date().toISOString();
  let point;
  let filters;
  try {
    const numeric = (name: string) => query.get(name)?.trim() ? Number(query.get(name)) : NaN;
    point = validateWildfirePoint(numeric("latitude"), numeric("longitude"));
    filters = validateEarthquakeHistoryFilters({
      startDate: query.get("startDate"), endDate: query.get("endDate"),
      radiusKm: numeric("radiusKm"), minimumMagnitude: numeric("minimumMagnitude"),
    }, checkedAt);
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Enter valid history filters." }, { status: 400 });
  }
  try {
    const result = await checkEarthquakeHistory(point, filters, request.signal, checkedAt);
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "USGS earthquake history could not be checked. Try again." }, { status: 502 });
  }
}
