import assert from "node:assert/strict";
import test from "node:test";
import { createRequire } from "node:module";
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import { defaultEarthquakeHistoryFilters, validateEarthquakeHistoryFilters } from "../src/lib/data/earthquake-history.ts";

const nativeRequire = createRequire(import.meta.url);
function historyRuntime() {
  const modules = new Map();
  function load(filename) {
    if (modules.has(filename)) return modules.get(filename).exports;
    const loaded = { exports: {} };
    modules.set(filename, loaded);
    const javascript = ts.transpileModule(readFileSync(filename, "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    const require = (specifier) => {
      if (!specifier.startsWith(".") && !specifier.startsWith("@/")) return nativeRequire(specifier);
      const base = specifier.startsWith("@/") ? resolve("src", specifier.slice(2)) : resolve(dirname(filename), specifier);
      const path = [base + ".ts", base + ".tsx"].find(existsSync);
      if (!path) throw new Error(`Missing module ${specifier}`);
      return load(path);
    };
    runInNewContext(javascript, { module: loaded, exports: loaded.exports, require, Date, URL, URLSearchParams, AbortSignal, Response, Error, fetch }, { filename });
    return loaded.exports;
  }
  return { server: load(resolve("src/lib/data/earthquake-history-server.ts")), route: load(resolve("src/app/api/echo/earthquakes/route.ts")) };
}

const point = { latitude: 42.9849503, longitude: 144.3820491 };
const checkedAt = "2026-11-17T09:38:00.000Z";
const filters = defaultEarthquakeHistoryFilters(checkedAt);
const event = (id, time = "2026-10-15T12:00:00Z") => ({
  id: `us${id}`, properties: { title: "Published event", url: `https://earthquake.usgs.gov/earthquakes/eventpage/us${id}`,
    mag: 4.8, time: Date.parse(time), updated: Date.parse(time) + 10000 },
  geometry: { type: "Point", coordinates: [144.5, 43, 15] },
});
const page = (features) => Response.json({ type: "FeatureCollection", features });

test("history defaults and validation bound the city query without declaring a risk threshold", () => {
  assert.deepEqual(filters, { startDate: "2016-11-17", endDate: "2026-11-17", radiusKm: 200, minimumMagnitude: 4.5 });
  assert.deepEqual(validateEarthquakeHistoryFilters(filters, checkedAt), filters);
  for (const invalid of [{ startDate: "2026-02-30" }, { startDate: "1899-12-31" }, { endDate: "2026-11-18" },
    { startDate: "2026-11-18" }, { radiusKm: 501 }, { radiusKm: 0 }, { minimumMagnitude: -1 }, { minimumMagnitude: NaN }]) {
    assert.throws(() => validateEarthquakeHistoryFilters({ ...filters, ...invalid }, checkedAt));
  }
});

test("history source links retain selected dates, radius and magnitude and freeze today's end at the check time", () => {
  const { server } = historyRuntime();
  const query = server.earthquakeHistoryQuery(point, filters, checkedAt);
  const api = new URL(query.url).searchParams;
  assert.equal(api.get("starttime"), "2016-11-17T00:00:00.000Z");
  assert.equal(api.get("endtime"), checkedAt);
  assert.equal(api.get("maxradiuskm"), "200");
  assert.equal(api.get("minmagnitude"), "4.5");
  assert.equal(api.get("offset"), "1");
  assert.equal(api.get("limit"), "500");
  const search = JSON.parse(new URL(query.catalogUrl).searchParams.get("search")).params;
  for (const key of ["starttime", "endtime", "latitude", "longitude", "maxradiuskm", "minmagnitude", "eventtype"]) {
    assert.equal(search[key], api.get(key));
  }
  assert.equal(search.offset, undefined);
  assert.equal(search.limit, "2000");
  const older = server.earthquakeHistoryQuery(point, { ...filters, endDate: "2025-01-01" }, checkedAt);
  assert.equal(older.until, "2025-01-01T23:59:59.999Z");
});

test("history follows one-based pages and preserves source depths, revision times and empty success", async () => {
  const { server } = historyRuntime();
  const urls = [];
  const result = await server.checkEarthquakeHistory(point, filters, new AbortController().signal, checkedAt, async (url) => {
    urls.push(url);
    return urls.length === 1 ? page(Array.from({ length: 500 }, (_, index) => event(index))) : page([event(500)]);
  });
  assert.deepEqual(urls.map((url) => new URL(url).searchParams.get("offset")), ["1", "501"]);
  assert.equal(result.returnedCount, 501);
  assert.equal(result.pages, 2);
  assert.equal(result.partial, false);
  assert.equal(result.truncated, false);
  assert.equal(result.checkedAt, checkedAt);
  assert.equal(result.events[0].depthKm, 15);
  assert.equal(result.events[0].updatedAt, "2026-10-15T12:00:10.000Z");
  const empty = await server.checkEarthquakeHistory(point, filters, new AbortController().signal, checkedAt,
    async () => new Response(null, { status: 204 }));
  assert.equal(empty.returnedCount, 0);
  assert.equal(empty.partial, false);
});

test("a later source failure retains explicitly incomplete records; a first failure never becomes zero events", async () => {
  const { server } = historyRuntime();
  let requests = 0;
  const result = await server.checkEarthquakeHistory(point, filters, new AbortController().signal, checkedAt, async () => {
    if (requests++) throw new Error("Source disconnected");
    return page(Array.from({ length: 500 }, (_, index) => event(index)));
  });
  assert.equal(result.returnedCount, 500);
  assert.equal(result.partial, true);
  assert.equal(result.truncated, true);
  assert.match(result.reason, /could not be checked/);
  await assert.rejects(server.checkEarthquakeHistory(point, filters, new AbortController().signal, checkedAt,
    async () => { throw new Error("Source disconnected"); }), /disconnected/);
});

test("history caps records and flags changing paginated catalogs instead of inventing completeness", async () => {
  const { server } = historyRuntime();
  let requests = 0;
  const capped = await server.checkEarthquakeHistory(point, filters, new AbortController().signal, checkedAt, async () => {
    const offset = requests++ * 500;
    return page(Array.from({ length: 500 }, (_, index) => event(index + offset)));
  });
  assert.equal(capped.returnedCount, 2000);
  assert.equal(capped.truncated, true);
  assert.match(capped.reason, /limit/);
  requests = 0;
  const changed = await server.checkEarthquakeHistory(point, filters, new AbortController().signal, checkedAt, async () =>
    requests++ ? page([event(499), event(500)]) : page(Array.from({ length: 500 }, (_, index) => event(index))));
  assert.equal(changed.returnedCount, 501);
  assert.equal(changed.partial, true);
  assert.match(changed.reason, /changed/);
});

test("history cancels abandoned city checks and rejects invalid API parameters before contacting USGS", async () => {
  const { server, route } = historyRuntime();
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(server.checkEarthquakeHistory(point, filters, controller.signal, checkedAt,
    async () => { throw new Error("Should not request source"); }), { name: "AbortError" });
  const response = await route.GET(new Request("http://localhost/api/echo/earthquakes?latitude=43&longitude=144&startDate=bad"));
  assert.equal(response.status, 400);
});
