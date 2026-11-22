import assert from "node:assert/strict";
import test from "node:test";
import { loadComponent } from "./helpers/render-component.mjs";

const viewport = "geometry=-13200000,4000000,-13100000,4100000&maxAllowableOffset=20";
const feature = { attributes: { OBJECTID: 7, FHSZ_Description: "High" }, geometry: { rings: [[[0, 0, 1], [10, 0, 2], [10, 10, 3], [0, 0, 1]]] } };
const body = { spatialReference: { wkid: 3857 }, exceededTransferLimit: false, features: [feature] };

test("the same-origin wildfire adapter pins the official dataset and rejects unbounded or arbitrary source parameters", () => {
  const sourceUrl = loadComponent("src/lib/data/wildfire-zone-server.ts", "wildfireZoneSourceUrl");
  const url = new URL(sourceUrl(new URLSearchParams(viewport)));
  assert.equal(url.hostname, "services.arcgis.com");
  assert.match(url.pathname, /CalFire_FHSZSRA_2024\/FeatureServer\/0\/query$/);
  assert.equal(url.searchParams.get("orderByFields"), "OBJECTID ASC");
  assert.equal(url.searchParams.get("returnZ"), "false");
  assert.equal(url.searchParams.get("resultRecordCount"), "500");
  for (const invalid of [viewport + "&url=https://attacker.example", viewport + "&where=1%3D1", viewport + "&geometry=0,0,1,1",
    "geometry=0,0,9000000,9000000&maxAllowableOffset=20", viewport + "&resultOffset=6000", viewport + "&resultRecordCount=2000",
    "geometry=NaN,0,10,10&maxAllowableOffset=20"]) assert.throws(() => sourceUrl(new URLSearchParams(invalid)));
});

test("wildfire geometry uses the app adapter and preserves an actionable upstream failure", async () => {
  const urlFor = loadComponent("src/lib/data/wildfire-zones.ts", "wildfireViewportUrl");
  const url = urlFor({ zoom: 10, left: 42000, top: 95000, width: 900, height: 650 });
  assert.ok(url.startsWith("/api/echo/wildfire-zones?"));
  const load = loadComponent("src/lib/data/wildfire-zones.ts", "loadWildfirePolygons");
  await assert.rejects(load(url, new AbortController().signal, async (target) => {
    assert.ok(target.startsWith("/api/echo/wildfire-zones?"));
    return Response.json({ error: "CAL FIRE took too long to respond. Retry zones." }, { status: 504 });
  }), /took too long/);
});

test("the wildfire route validates before fetching, serves checked geometry, and keeps upstream failures distinct from empty coverage", async () => {
  const requests = [];
  const GET = loadComponent("src/app/api/echo/wildfire-zones/route.ts", "GET", {
    fetch: async (url) => { requests.push(url); return Response.json(body); }, console: { warn() {} },
  });
  const bad = await GET(new Request("http://localhost/api/echo/wildfire-zones?url=https://attacker.example"));
  assert.equal(bad.status, 400);
  assert.equal(requests.length, 0);
  const valid = await GET(new Request(`http://localhost/api/echo/wildfire-zones?${viewport}`));
  assert.equal(valid.status, 200);
  assert.equal((await valid.json()).features[0].attributes.OBJECTID, 7);
  assert.match(valid.headers.get("cache-control"), /max-age=3600/);
  assert.equal(requests.length, 1);
  const failing = loadComponent("src/app/api/echo/wildfire-zones/route.ts", "GET", {
    fetch: async () => Response.json({ error: "unavailable" }, { status: 503 }), console: { warn() {} },
  });
  const failure = await failing(new Request(`http://localhost/api/echo/wildfire-zones?${viewport}`));
  assert.equal(failure.status, 502);
  assert.match((await failure.json()).error, /503/);
  assert.equal(failure.headers.get("cache-control"), "no-store");
});

test("the wildfire adapter rejects oversized and invalid source bodies rather than caching them", async () => {
  const fetchPage = loadComponent("src/lib/data/wildfire-zone-server.ts", "fetchWildfireZonePage");
  await assert.rejects(fetchPage("https://example.test", new AbortController().signal,
    async () => new Response("{}", { headers: { "Content-Length": "9000000" } })), /too large/);
  await assert.rejects(fetchPage("https://example.test", new AbortController().signal,
    async () => Response.json({ ...body, features: [ { ...feature, attributes: { OBJECTID: 7, FHSZ_Description: "Invented" } } ] })), /Invalid/);
});
