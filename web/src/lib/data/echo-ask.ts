import type { EchoExplorer, EchoLayerId } from "../echo-explorer";
import { ECHO_LAYER_REGISTRY } from "../map/echo-layer-registry";
import { validateEarthquakeHistoryFilters, type EarthquakeHistoryFilters } from "./earthquake-history";
import { CAL_FIRE_SOURCE } from "./wildfire";
import type { EarthquakeHistory } from "./earthquake-history";

export type EchoAskCitation = { name: string; url?: string; time?: string };
export type EchoAskAnswer = { text: string; citations: EchoAskCitation[]; action?:
  { type: "select"; id: string | null } | { type: "filters"; filters: EarthquakeHistoryFilters } |
  { type: "layer"; layer: EchoLayerId; visible: boolean } | { type: "history"; enabled: boolean } };
export const ECHO_ASK_PROMPTS = ["Summarize displayed earthquakes", "Show the strongest earthquake", "Explain the map layers", "What official alerts apply?"];
const unavailable = "I don't have that for this area. In an emergency call 911 or your local emergency number.";

function historyCitation(snapshot: EchoExplorer): EchoAskCitation[] {
  return snapshot.earthquakes?.status === "checked" ? [{ name: "USGS catalog - displayed records", url: snapshot.earthquakes.data.catalogUrl, time: snapshot.earthquakes.checkedAt }] : [];
}

export function answerEchoQuestion(question: string, snapshot: EchoExplorer): EchoAskAnswer {
  if (snapshot.pending) return { text: "This location is still being checked. Wait for the source checks to finish before asking about its records.", citations: [] };
  const text = question.trim().toLowerCase();
  const history = snapshot.earthquakes?.status === "checked" ? snapshot.earthquakes : null;
  const events = history?.data.events ?? [];
  const citations = historyCitation(snapshot);
  const layers = Object.values(ECHO_LAYER_REGISTRY);
  const requestedLayer = /plate|tectonic/.test(text) ? "plates" : /wildfire|cal fire/.test(text) ? "wildfire" : /earthquake|epicenter/.test(text) ? "earthquakes" : undefined;
  if (requestedLayer && /^(show|hide|enable|disable|turn (on|off))\b/.test(text) && /layer|plate|tectonic|wildfire|cal fire|epicenter/.test(text)) {
    const visible = !/^(hide|disable|turn off)\b/.test(text);
    if (requestedLayer === "wildfire" && snapshot.result?.wildfire.status === "unavailable" && snapshot.result.wildfire.outOfCoverage) {
      return { text: "The CAL FIRE map covers California State Responsibility Areas. It cannot describe wildfire hazard at this location.", citations: [{ name: CAL_FIRE_SOURCE.name, url: CAL_FIRE_SOURCE.mapUrl, time: CAL_FIRE_SOURCE.effectiveDate }] };
    }
    const layer = ECHO_LAYER_REGISTRY[requestedLayer];
    return { text: `${visible ? "Showing" : "Hiding"} ${layer.title.toLowerCase()}. ${layer.description}`, citations: [{ name: layer.source, url: layer.sourceUrl }], action: { type: "layer", layer: requestedLayer, visible } };
  }
  const years = text.match(/\b(?:from|since)\s+(19\d{2}|20\d{2})(?:\s+(?:to|through|until)\s+(19\d{2}|20\d{2}))?\b/);
  const magnitude = text.match(/\b(?:magnitude|mag|m)\s*(?:>=|at least|above|over)?\s*(10(?:\.0)?|\d(?:\.\d)?)\b/);
  const radius = text.match(/\b(?:within|radius)\s+(\d{1,3})\s*(?:km|kilometers)\b/);
  if (/^(show|hide|enable|disable|turn (on|off))\b/.test(text) && /earthquake history|recent earthquakes/.test(text) && !years && !magnitude && !radius) {
    const enabled = /earthquake history/.test(text) && !/^(hide|disable|turn off)\b/.test(text);
    return { text: enabled ? "Loading earthquake history using the dates in Layers." : "Returning to recent earthquakes from the last 30 days.",
      citations: [], action: { type: "history", enabled } };
  }
  if (/earthquake|history|catalog/.test(text) && (years || magnitude || radius)) {
    try {
      const filters = validateEarthquakeHistoryFilters({ ...snapshot.filters,
        ...(years ? { startDate: `${years[1]}-01-01`, ...(years[2] ? { endDate: `${years[2]}-12-31` } : {}) } : {}),
        ...(magnitude ? { minimumMagnitude: Number(magnitude[1]) } : {}), ...(radius ? { radiusKm: Number(radius[1]) } : {}) });
      return { text: `Checking earthquake history from ${filters.startDate} through ${filters.endDate} UTC, within ${filters.radiusKm} km, magnitude ${filters.minimumMagnitude} and above. Map and Analysis will use the new query when it finishes.`, citations,
        action: { type: "filters", filters } };
    } catch (error) { return { text: error instanceof Error ? error.message : "Check the requested history filters.", citations: [] }; }
  }
  if (/strongest|largest|biggest|highest magnitude/.test(text)) {
    const strongest = events.reduce<typeof events[number] | null>((best, event) => {
      if (typeof event.magnitude !== "number") return best;
      return !best || typeof best.magnitude !== "number" || event.magnitude > best.magnitude ? event : best;
    }, null);
    if (!strongest || !history) return { text: events.length ? "The returned records do not have magnitudes to compare." : `${unavailable} No matching earthquake records are loaded.`, citations };
    const incomplete = "history" in history.data ? (history.data as EarthquakeHistory).partial || (history.data as EarthquakeHistory).truncated : events.length >= history.data.limit;
    return { text: `Selected ${strongest.title}. It has the highest reported magnitude among the returned records, not necessarily every earthquake in this area. Recorded ${strongest.occurredAt}. ${incomplete ? "This query is incomplete." : ""}${history.isStale ? " May be out of date." : ""}`.trim(),
      citations: [{ name: "USGS event record", url: strongest.url, time: strongest.updatedAt ?? strongest.occurredAt }, ...citations], action: { type: "select", id: strongest.id } };
  }
  if (/show all|fit all/.test(text)) return { text: "Showing all returned earthquake locations with the selected area.", citations, action: { type: "select", id: null } };
  if (/alert|order|warning|evacuat/.test(text)) {
    const alerts = snapshot.result?.alerts;
    if (!alerts || alerts.status !== "checked") return { text: unavailable, citations: [] };
    if (!alerts.data.length) return { text: `No active NWS alerts were returned at the last check. This does not establish that the area is safe.${alerts.isStale ? " May be out of date." : ""}`, citations: [{ name: "National Weather Service", url: "https://www.weather.gov/alerts", time: alerts.checkedAt }] };
    return { text: `${alerts.isStale ? "May be out of date.\n\n" : ""}${alerts.data.map((alert) => `${alert.headline}\n${alert.instruction ?? "Open the alert for its full official text."}`).join("\n\n")}`,
      citations: alerts.data.map((alert) => ({ name: alert.headline, url: alert.webUrl ?? alert.url, time: alert.sent })) };
  }
  if (/wildfire|cal fire/.test(text) && /risk|hazard|here|point/.test(text) && !/layer/.test(text)) {
    const source = snapshot.result?.wildfire;
    if (source?.status !== "checked" || source.data.status !== "match") return { text: unavailable, citations: [] };
    return { text: `The selected point intersects the published CAL FIRE ${source.data.category} hazard zone. This is a long-term modeled hazard category, not a current fire alert.${source.isStale ? " May be out of date." : ""}`,
      citations: [{ name: CAL_FIRE_SOURCE.name, url: CAL_FIRE_SOURCE.mapUrl, time: CAL_FIRE_SOURCE.effectiveDate }, { name: "Point check", url: CAL_FIRE_SOURCE.mapUrl, time: source.checkedAt }] };
  }
  if (/flood|landslide|local|government/.test(text)) {
    const hazard = /flood/.test(text) ? "flood" : /landslide/.test(text) ? "landslide" : undefined;
    const sources = snapshot.government?.sources.filter((source) => source.area && source.area.level !== "state" && (!hazard || source.hazard === hazard)).slice(0, 3) ?? [];
    return sources.length ? { text: sources.map((source) => `${source.title}: ${source.summary}`).join("\n\n") + "\n\nPublished local context does not establish a current incident or an address-level hazard category.",
      citations: sources.map((source) => ({ name: source.title, url: source.url, time: source.publishedAt ?? snapshot.government!.updatedAt })) } : { text: unavailable, citations: [] };
  }
  if (/layer|tectonic|plate|wildfire|cal fire/.test(text)) {
    const shown = requestedLayer ? [ECHO_LAYER_REGISTRY[requestedLayer]] : layers.filter((layer) => snapshot.layers[layer.id]);
    return { text: shown.length ? shown.map((layer) => `${layer.title}: ${layer.description} ${layer.vintage}`).join("\n\n") : "No optional layers are enabled. Open Layers to choose one.",
      citations: shown.map((layer) => ({ name: layer.source, url: layer.sourceUrl, ...(layer.id === "wildfire" ? { time: CAL_FIRE_SOURCE.effectiveDate } : {}) })) };
  }
  if (/earthquake|history|happened|summari[sz]e|activity/.test(text)) {
    if (!history) return { text: unavailable, citations: [] };
    const data = history.data;
    const historic = "history" in data ? data as EarthquakeHistory : undefined;
    const incomplete = historic ? historic.partial || historic.truncated : events.length >= data.limit;
    const period = historic ? `${historic.filters.startDate} through ${historic.filters.endDate}` : `${data.since} through ${history.checkedAt} (last 30 days)`;
    return { text: `${incomplete ? "At least " : ""}${events.length} earthquake records were returned within ${data.radiusKm} km, magnitude ${data.minimumMagnitude} and above, from ${period} UTC. ${events.length ? "Select an event to inspect its location and official record." : "No matching records does not mean there is no hazard."} ${incomplete ? "The result is incomplete; narrow the filters." : "Catalog coverage varies by period and network."}${history.isStale ? " May be out of date." : ""} Past events do not predict the next earthquake.`, citations };
  }
  return { text: `${unavailable} I can summarize loaded earthquake history, select the strongest returned event, change history filters, toggle or explain layers, and quote connected official alerts. Try: Show earthquake history since 2010 magnitude 5 within 200 km.`, citations: [] };
}

export function applyEchoAskAction(action: EchoAskAnswer["action"], explorer: EchoExplorer) {
  if (action?.type === "select") explorer.selectEvent(action.id);
  if (action?.type === "filters") explorer.applyFilters(action.filters);
  if (action?.type === "layer") explorer.setLayer(action.layer, action.visible);
  if (action?.type === "history") explorer.setHistoryEnabled(action.enabled);
}
