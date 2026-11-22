import assert from "node:assert/strict";
import test from "node:test";
import { loadComponent, renderComponent } from "./helpers/render-component.mjs";

const tilesFor = loadComponent("src/lib/data/plate-boundaries.ts", "getPlateBoundaryTiles");
const createCache = loadComponent("src/lib/data/plate-boundaries.ts", "createPlateTileCache");

test("plate tiles wrap longitude, clamp polar rows and use ArcGIS row/column ordering", () => {
  const tiles = tilesFor({ zoom: 2, left: -10, top: -10, width: 300, height: 300 });
  assert.equal(tiles.length, 6);
  const first = tiles[0];
  assert.equal(first.key, "2/0/3");
  assert.match(first.url, /map_plateboundaries\/MapServer\/tile\/2\/0\/3$/);
  assert.equal(first.left, -246);
  assert.equal(first.top, 10);
  assert.ok(tiles.every((tile) => tile.top >= 0));
  assert.equal(tilesFor({ zoom: 2, left: 0, top: 1100, width: 300, height: 300 }).length, 0);
});

test("fractional and detailed views scale source tiles instead of requesting unpopulated higher cache levels", () => {
  const tiles = tilesFor({ zoom: 12.5, left: 120000, top: 100000, width: 1000, height: 700 });
  assert.ok(tiles.length > 0 && tiles.length < 12);
  assert.ok(tiles.every((tile) => tile.key.startsWith("11/") && tile.size === 256 * 2 ** 1.5));
  assert.equal(tilesFor({ zoom: NaN, left: 0, top: 0, width: 1000, height: 700 }).length, 0);
});

test("plate tile cache shares pending images, retries errors and evicts least recently used tiles", async () => {
  let calls = 0;
  let failed = true;
  const cache = createCache(async (url) => {
    calls++;
    if (url === "retry" && failed) throw new Error("Offline");
    return { src: url };
  }, 2);
  const first = cache.read("a", "first");
  assert.equal(cache.read("a", "first"), first);
  assert.equal((await first).src, "first");
  assert.equal(calls, 1);
  await assert.rejects(cache.read("failed", "retry"), /Offline/);
  assert.equal(cache.peek("failed"), undefined);
  failed = false;
  await cache.read("failed", "retry");
  await cache.read("a", "first");
  await cache.read("b", "second");
  assert.equal(cache.peek("failed"), undefined);
  assert.equal(cache.peek("a").src, "first");
  assert.equal(cache.peek("b").src, "second");
});

test("plate overlay adds no map card and keeps its scientific context in Layers", () => {
  const html = renderComponent("src/components/map/plate-boundary-overlay.tsx", "PlateBoundaryOverlay", {
    viewport: { zoom: 8, left: 1000, top: 1000, width: 900, height: 650 },
  });
  assert.match(html, /plate-boundary-overlay/);
  assert.doesNotMatch(html, /<section|<h2|legend/);
  const layers = renderComponent("src/components/echo/echo-layer-panel.tsx", "EchoLayerPanel", { wildfireAvailable: false });
  assert.match(layers, /Bird \(2003\)/);
  assert.match(layers, /MapServer\/legend/);
  assert.match(layers, /do not predict/);
});

const loadGeometry = loadComponent("src/lib/data/plate-geometry-server.ts", "loadPlateGeometry");
function boundaryPage(id, path = [[178, 10], [-178, 12]]) {
  return { spatialReference: { wkid: 4326 }, features: [{ attributes: { OBJECTID: id, LABEL: "Transform Boundary" },
    geometry: { paths: [path] } }] };
}

test("vector queries keep both official layers, page in stable order and split dateline lines", async () => {
  const calls = [];
  const geometry = await loadGeometry(new AbortController().signal, async (input) => {
    const url = new URL(input);
    calls.push(url);
    const offset = Number(url.searchParams.get("resultOffset"));
    const next = boundaryPage(1 + offset);
    if (url.pathname.endsWith("/1/query") && !offset) next.exceededTransferLimit = true;
    return Response.json(next);
  });
  assert.equal(calls.length, 3);
  assert.ok(calls.every((url) => url.hostname === "earthquake.usgs.gov" && url.searchParams.get("outSR") === "4326"
    && url.searchParams.get("orderByFields") === "OBJECTID ASC"));
  assert.deepEqual(Array.from(geometry.features, (f) => f.id), ["1:1", "1:2", "0:1"]);
  assert.equal(geometry.features[2].properties.microplate, true);
  assert.deepEqual(JSON.parse(JSON.stringify(geometry.features[0].geometry.coordinates)), [[[178, 10], [180, 11]], [[-180, 11], [-178, 12]]]);
});

test("upstream errors, repeated pages or malformed lines do not become an empty valid overlay", async () => {
  for (const payload of [{ error: { code: 400 } }, { features: [] }, boundaryPage(1, [[2, 4]]),
    { ...boundaryPage(1), exceededTransferLimit: true }]) {
    await assert.rejects(loadGeometry(new AbortController().signal, async () => Response.json(payload)));
  }
});
