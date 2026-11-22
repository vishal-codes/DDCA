import { catalogSearchUrl, EARTHQUAKE_SOURCE, readEarthquakeEvents, type ObservedEarthquake } from "./earthquakes";
import { validateEarthquakeHistoryFilters, type EarthquakeHistory, type EarthquakeHistoryFilters } from "./earthquake-history";
import { validateWildfirePoint, type WildfirePoint } from "./wildfire";

export const EARTHQUAKE_HISTORY_LIMIT = 2000;
export const EARTHQUAKE_HISTORY_PAGE_SIZE = 500;

export function earthquakeHistoryQuery(point: WildfirePoint, input: EarthquakeHistoryFilters, checkedAt: string, offset = 1) {
  validateWildfirePoint(point.latitude, point.longitude);
  const filters = validateEarthquakeHistoryFilters(input, checkedAt);
  if (!Number.isInteger(offset) || offset < 1 || offset > EARTHQUAKE_HISTORY_LIMIT) throw new Error("Invalid history page.");
  const since = `${filters.startDate}T00:00:00.000Z`;
  const until = new Date(Math.min(Date.parse(`${filters.endDate}T23:59:59.999Z`), Date.parse(checkedAt))).toISOString();
  const query = new URLSearchParams({
    format: "geojson", latitude: String(point.latitude), longitude: String(point.longitude), maxradiuskm: String(filters.radiusKm),
    starttime: since, endtime: until, minmagnitude: String(filters.minimumMagnitude), eventtype: "earthquake",
    limit: String(EARTHQUAKE_HISTORY_PAGE_SIZE), offset: String(offset), orderby: "time", nodata: "204",
  });
  const search = new URLSearchParams(query);
  search.delete("offset");
  search.set("limit", String(EARTHQUAKE_HISTORY_LIMIT));
  return { url: `${EARTHQUAKE_SOURCE.api}?${query}`, catalogUrl: catalogSearchUrl(point, search), since, until, filters };
}

export async function checkEarthquakeHistory(
  point: WildfirePoint, filters: EarthquakeHistoryFilters, signal: AbortSignal,
  checkedAt = new Date().toISOString(), fetcher: typeof fetch = fetch,
): Promise<EarthquakeHistory> {
  const query = earthquakeHistoryQuery(point, filters, checkedAt);
  const events = new Map<string, ObservedEarthquake>();
  const sourceSignal = AbortSignal.any([signal, AbortSignal.timeout(20000)]);
  let pages = 0;
  let truncated = false;
  let partial = false;
  let reason: string | undefined;
  for (let offset = 1; offset <= EARTHQUAKE_HISTORY_LIMIT; offset += EARTHQUAKE_HISTORY_PAGE_SIZE) {
    try {
      sourceSignal.throwIfAborted();
      const { url } = earthquakeHistoryQuery(point, query.filters, checkedAt, offset);
      const response = await fetcher(url, { signal: sourceSignal, cache: "no-store", headers: { Accept: "application/geo+json" } });
      if (!response.ok) throw new Error("The USGS history request failed.");
      const page = response.status === 204 ? [] : readEarthquakeEvents(await response.json());
      if (page.length > EARTHQUAKE_HISTORY_PAGE_SIZE) throw new Error("Invalid USGS history page size.");
      let duplicates = false;
      for (const event of page) {
        if (events.has(event.id)) duplicates = true;
        events.set(event.id, event);
      }
      pages++;
      if (duplicates) {
        partial = true;
        reason = "The catalog changed while pages were loading. Refresh to check the records again.";
      }
      if (page.length < EARTHQUAKE_HISTORY_PAGE_SIZE) break;
      if (offset + EARTHQUAKE_HISTORY_PAGE_SIZE > EARTHQUAKE_HISTORY_LIMIT) {
        truncated = true;
        reason = "The display limit was reached. Narrow the dates, radius or magnitude to check more of this catalog.";
      }
    } catch (error) {
      signal.throwIfAborted();
      if (!pages) throw error;
      partial = true;
      truncated = true;
      reason = "Some USGS history pages could not be checked. Showing the pages received; refresh to try again.";
      break;
    }
  }
  return {
    history: true, events: [...events.values()], since: query.since, until: query.until,
    radiusKm: query.filters.radiusKm, minimumMagnitude: query.filters.minimumMagnitude, filters: query.filters,
    limit: EARTHQUAKE_HISTORY_LIMIT, catalogUrl: query.catalogUrl, checkedAt,
    truncated, partial, ...(reason ? { reason } : {}), returnedCount: events.size, pages,
  };
}
