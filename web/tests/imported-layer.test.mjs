import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { readLayerFile, parseRegionalGeoJSON } from "../src/lib/data/imported-layer.ts";
import { loadComponent, renderComponent } from "./helpers/render-component.mjs";

const feature = (type, coordinates) => ({ type: "Feature", properties: {}, geometry: { type, coordinates } });
const file = new URL("../public/examples/ridgecrest-2019.geojson", import.meta.url);

test("the downloadable Ridgecrest file imports through the file-input path at both event locations", async () => {
  const bytes = await readFile(file);
  const result = await readLayerFile(new File([bytes], "ridgecrest-2019.geojson"));
  assert.deepEqual(result.data.features.map((item) => item.geometry.coordinates), [[-117.504, 35.705], [-117.599, 35.77]]);
  assert.deepEqual(result.extent, [{ longitude: -117.599, latitude: 35.705 }, { longitude: -117.504, latitude: 35.77 }]);
  const html = renderComponent("src/components/echo/import-layer-panel.tsx", "ImportLayerPanel", { layer: null });
  assert.match(html, /href="\/examples\/ridgecrest-2019.geojson" download/);
  for (const name of ["file", "title", "symbol", "disaster"]) assert.ok(html.includes(`name="${name}"`));
});

test("multipart geometry, holes and USGS depth coordinates display as bounded 2D shapes", () => {
  const outer = [[0, 0], [3, 0], [3, 3], [0, 0]], hole = [[1, 0.2], [2, 0.2], [2, 0.5], [1, 0.2]];
  const input = { type: "FeatureCollection", features: [feature("MultiPoint", [[1, 2, 8], [3, 4, 0]]),
    feature("MultiLineString", [[[0, 0], [1, 1]]]), feature("MultiPolygon", [[outer, hole]])] };
  const { data } = parseRegionalGeoJSON(JSON.stringify(input));
  assert.deepEqual(data.features.map((part) => part.geometry.type), ["Point", "Point", "LineString", "Polygon"]);
  assert.deepEqual(data.features[0].geometry.coordinates, [1, 2]);
  assert.deepEqual(data.features.at(-1).geometry.coordinates, [outer, hole]);
});

test("bad uploads fail as a whole and size limits are enforced before reading the file", async () => {
  for (const raw of [feature("Point", [10, 100]), feature("Point", ["2", 20]), feature("LineString", [[0, 0]]),
    feature("Polygon", [[[0, 1], [1, 0], [1, 1], [0, 0]]]), { ...feature("Point", [0, 0]), crs: {} },
    { type: "FeatureCollection", features: [] }, feature("MultiPoint", Array(2001).fill([10, 10])),
    feature("LineString", Array(30001).fill([0, 0]))]) {
    assert.throws(() => parseRegionalGeoJSON(JSON.stringify(raw)));
  }
  assert.throws(() => parseRegionalGeoJSON("{"), /valid JSON/);
  await assert.rejects(readLayerFile({ size: 2 ** 21 + 1, text() { assert.fail("large file read"); } }), /2 MiB/);
});

test("custom geometry is reused for visibility changes and removed cleanly on replacement or removal", async () => {
  const sync = loadComponent("src/lib/map/imported-overlay.ts", "syncImportedOverlay");
  const sources = new Map(), layers = new Map();
  const map = {
    hasImage: () => true,
    getSource: (id) => sources.get(id), addSource: (id, spec) => sources.set(id, { data: spec.data, setData(data) { this.data = data; } }),
    getLayer: (id) => layers.get(id), addLayer: (spec) => layers.set(spec.id, spec),
    setLayoutProperty(id, key, value) { const layer = layers.get(id); (layer.layout ??= {})[key] = value; },
    removeLayer: (id) => layers.delete(id), removeSource: (id) => sources.delete(id),
  };
  const original = { ...parseRegionalGeoJSON(await readFile(file, "utf8")), symbol: "square", visible: true };
  sync(map, original);
  const source = sources.get("echo-upload");
  assert.equal(source.data.features.length, 2);
  assert.equal(layers.get("echo-upload-points").layout["icon-image"], "echo-upload-square");
  const hidden = { ...original, visible: false };
  sync(map, hidden, original);
  assert.ok([...layers.values()].every((layer) => layer.layout.visibility === "none"));
  const next = { ...original, ...parseRegionalGeoJSON(JSON.stringify(feature("Point", [45, 12]))), symbol: "triangle" };
  sync(map, next, hidden);
  assert.equal(sources.get("echo-upload"), source);
  assert.equal(source.data.features.length, 1);
  assert.equal(layers.get("echo-upload-points").layout["icon-image"], "echo-upload-triangle");
  sync(map, null, next);
  assert.equal(layers.size, 0); assert.equal(sources.size, 0);
});
