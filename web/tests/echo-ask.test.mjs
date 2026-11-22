import assert from "node:assert/strict";
import test from "node:test";
import { loadComponent } from "./helpers/render-component.mjs";

const answer = loadComponent("src/lib/data/echo-ask.ts", "answerEchoQuestion");
const apply = loadComponent("src/lib/data/echo-ask.ts", "applyEchoAskAction");
const checkedAt = "2026-11-17T09:38:00.000Z";
const filters = { startDate: "2016-11-17", endDate: "2026-11-17", radiusKm: 200, minimumMagnitude: 4.5 };
const events = [4.8, 6.1, null].map((magnitude, i) => ({ id: `us${i}`, title: `Recorded event ${i}`, magnitude,
  latitude: 43, longitude: 144, occurredAt: "2026-01-15T00:00:00Z", url: `https://earthquake.usgs.gov/earthquakes/eventpage/us${i}` }));
function explorer() {
  const history = { status: "checked", checkedAt, data: { history: true, events, filters, ...filters,
    catalogUrl: "https://earthquake.usgs.gov/earthquakes/map/?range=search", partial: false, truncated: false } };
  return { point: { latitude: 43, longitude: 144 }, result: {
    alerts: { status: "unavailable", outOfCoverage: true }, wildfire: { status: "unavailable", outOfCoverage: true },
  }, history, earthquakes: history, historyEnabled: true, setHistoryEnabled() {}, filters,
    pending: false, selectedId: null, layers: { earthquakes: true, plates: false, wildfire: false },
    selectEvent() {}, applyFilters() {}, setLayer() {} };
}

test("Ask summarizes the loaded filtered snapshot and preserves its source time and completeness limits", () => {
  const snapshot = explorer();
  const result = answer("Summarize earthquake history", snapshot);
  assert.match(result.text, /3 earthquake records.*200 km.*4.5.*2016-11-17.*2026-11-17/);
  assert.match(result.text, /do not predict/);
  assert.equal(result.citations[0].time, checkedAt);
  snapshot.history.data.truncated = true;
  snapshot.history.isStale = true;
  const partial = answer("Summarize earthquake history", snapshot);
  assert.match(partial.text, /At least 3/);
  assert.match(partial.text, /incomplete/);
  assert.match(partial.text, /May be out of date/);
});

test("Ask selects the largest returned magnitude through an app action without fetching or inventing a risk score", () => {
  const snapshot = explorer();
  const result = answer("Show the strongest earthquake", snapshot);
  assert.equal(result.action.type, "select");
  assert.equal(result.action.id, "us1");
  assert.match(result.text, /among the returned records/);
  assert.equal(result.citations[0].url, events[1].url);
  const selected = [];
  apply(result.action, { ...snapshot, selectEvent: (id) => selected.push(id) });
  assert.deepEqual(selected, ["us1"]);
});

test("Ask filter requests validate before changing the same history controls and reject unsupported future dates", () => {
  const snapshot = explorer();
  const result = answer("Show earthquake history from 2011 to 2020 magnitude 5 within 150 km", snapshot);
  assert.equal(result.action.type, "filters");
  assert.equal(result.action.filters.startDate, "2011-01-01");
  assert.equal(result.action.filters.endDate, "2020-12-31");
  assert.equal(result.action.filters.minimumMagnitude, 5);
  assert.equal(result.action.filters.radiusKm, 150);
  assert.equal(answer("Show earthquake history since 2099", snapshot).action, undefined);
});

test("Ask uses scoped layer controls and exact official instructions instead of another region's feeds", () => {
  const snapshot = explorer();
  const plates = answer("Show plate boundaries", snapshot);
  assert.equal(plates.action.layer, "plates");
  assert.equal(plates.action.visible, true);
  assert.equal(answer("Show CAL FIRE layer", snapshot).action, undefined);
  assert.match(answer("What official alerts apply?", snapshot).text, /I don't have that for this area/);
  snapshot.result.alerts = { status: "checked", checkedAt, data: [{ headline: "Official alert headline", instruction: "Stay away from the water.",
    webUrl: "https://forecast.weather.gov/wwamap/wwatxtget.php?cwa=lox&wwa=beach+hazards+statement", url: "https://api.weather.gov/alerts/example", sent: checkedAt }] };
  const alert = answer("What official alerts apply?", snapshot);
  assert.equal(alert.text, "Official alert headline\nStay away from the water.");
  assert.ok(alert.citations[0].url.startsWith("https://forecast.weather.gov/"));
});

test("Ask waits for all checks and distinguishes an empty catalog from unavailable data", () => {
  const snapshot = explorer();
  assert.match(answer("Show the strongest earthquake", { ...snapshot, pending: true }).text, /still being checked/);
  snapshot.history.data.events = [];
  const empty = answer("Summarize earthquake history", snapshot);
  assert.match(empty.text, /No matching records does not mean/);
  assert.equal(empty.citations.length, 1);
  snapshot.history = { status: "unavailable" };
  snapshot.earthquakes = snapshot.history;
  assert.match(answer("Summarize earthquake history", snapshot).text, /I don't have that for this area/);
  assert.equal(answer("Summarize earthquake history", snapshot).citations.length, 0);
});

test("Ask local context cites only matching city or district evidence and preserves coverage gaps", () => {
  const snapshot = explorer();
  snapshot.government = { updatedAt: checkedAt, sources: [
    { hazard: "flood", title: "City flood history", summary: "Published historical account.", url: "https://example.gov/city", publishedAt: null, area: { level: "city" } },
    { hazard: "flood", title: "State report", summary: "Broader state context.", url: "https://example.gov/state", area: { level: "state" } },
  ] };
  const local = answer("What local flood context do we have?", snapshot);
  assert.match(local.text, /Published historical account/);
  assert.doesNotMatch(local.text, /Broader state context/);
  assert.equal(local.citations[0].time, checkedAt);
  assert.match(answer("What landslide context is available?", snapshot).text, /I don't have that for this area/);
});

test("Ask summarizes the active recent records and switches history through the same layer action", () => {
  const snapshot = explorer();
  snapshot.historyEnabled = false;
  snapshot.history = null;
  snapshot.earthquakes = { status: "checked", checkedAt, data: { events: [events[0]], radiusKm: 100,
    minimumMagnitude: 2.5, since: "2026-10-18T09:38:00Z", limit: 100, catalogUrl: "https://earthquake.usgs.gov/earthquakes/map/?recent" } };
  const recent = answer("Summarize displayed earthquakes", snapshot);
  assert.match(recent.text, /1 earthquake records.*100 km/);
  assert.match(recent.text, /last 30 days/);
  assert.equal(recent.citations[0].url, snapshot.earthquakes.data.catalogUrl);
  const history = answer("Show earthquake history", snapshot);
  assert.equal(history.action.type, "history");
  assert.equal(history.action.enabled, true);
  const changes = [];
  apply(history.action, { ...snapshot, setHistoryEnabled: (enabled) => changes.push(enabled) });
  assert.deepEqual(changes, [true]);
  assert.equal(answer("Show recent earthquakes", snapshot).action.enabled, false);
});
