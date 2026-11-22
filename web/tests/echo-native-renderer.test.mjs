import assert from "node:assert/strict";
import test from "node:test";
import { loadComponent, renderComponent } from "./helpers/render-component.mjs";

const createRenderer = loadComponent("src/lib/map/echo-native-layers.ts", "createNativeLayerRenderer");
const wildfireFeature = loadComponent("src/lib/map/wildfire-geojson.ts", "wildfireFeature");
const point = { latitude: 34.35, longitude: -118.4 };
const events = [{ ...point, id: "us1", magnitude: 4.8, title: "Published event", url: "https://earthquake.usgs.gov/earthquakes/eventpage/us1", occurredAt: "2026-11-17T00:00:00Z" }];
const polygon = { id: 7, category: "High", rings: [[[0, 0], [0, 1000], [1000, 1000], [1000, 0], [0, 0]]] };
const base = { point, earthquakes: events, selectedId: null, polygons: [polygon], wildfireVisible: true, wildfireOpacity: 55,
  platesVisible: true, colors: { accent: "#0f766e", surface: "#ffffff", text: "#111111" } };
function fakeMap() {
  const sources = new Map(), layers = new Map();
  const calls = [];
  let moving = false;
  return { sources, layers, calls, setMoving(value) { moving = value; }, isMoving: () => moving, isStyleLoaded: () => true,
    getSource: (id) => sources.get(id), getLayer: (id) => layers.get(id), getStyle: () => ({ layers: [{ id: "labels", type: "symbol" }] }),
    addSource(id, spec) { calls.push(["source", id]); sources.set(id, { spec, setData(data) { calls.push(["data", id]); this.spec.data = data; } }); },
    addLayer(spec, before) { calls.push(["layer", spec.id, before]); layers.set(spec.id, spec); },
    setPaintProperty(id, name, value) { calls.push(["paint", id, name, value]); },
    setLayoutProperty(id, name, value) { calls.push(["layout", id, name, value]); },
  };
}

test("native layers do no geometry rebuilds or paint work across camera frames and unchanged idle events", () => {
  const map = fakeMap(), renderer = createRenderer(map);
  renderer.sync(base);
  assert.equal(map.sources.get("echo-wildfire").spec.type, "geojson");
  assert.equal(map.sources.get("echo-plates").spec.type, "raster");
  assert.equal(map.layers.get("echo-earthquake-points").type, "circle");
  const before = map.calls.length;
  map.setMoving(true);
  for (let frame = 0; frame < 120; frame++) renderer.sync({ ...base });
  map.setMoving(false);
  for (let idle = 0; idle < 5; idle++) renderer.sync({ ...base, colors: { ...base.colors } });
  assert.equal(map.calls.length, before);
});

test("selecting an epicenter updates its highlight without resending CAL FIRE or earthquake geometry", () => {
  const map = fakeMap(), renderer = createRenderer(map);
  renderer.sync(base);
  const before = map.calls.length;
  renderer.sync({ ...base, selectedId: "us1" });
  const changes = map.calls.slice(before);
  assert.equal(changes.filter(([kind]) => kind === "data").length, 0);
  assert.ok(changes.some(([kind, id, key]) => kind === "paint" && id === "echo-earthquake-points" && key === "circle-radius"));
  renderer.sync({ ...base, earthquakes: [...events, { ...events[0], id: "us2" }] });
  assert.equal(map.calls.filter(([kind, id]) => kind === "data" && id === "echo-earthquake-points").length, 1);
  assert.equal(map.calls.filter(([kind, id]) => kind === "data" && id === "echo-wildfire").length, 0);
});

test("a theme style reload restores the same layer data and visibility without another source query", () => {
  const map = fakeMap(), renderer = createRenderer(map);
  renderer.sync(base);
  map.sources.clear(); map.layers.clear(); renderer.reset();
  renderer.sync({ ...base, wildfireVisible: false, platesVisible: false });
  assert.equal(map.sources.has("echo-wildfire"), false);
  assert.equal(map.sources.has("echo-plates"), false);
  assert.equal(map.sources.get("echo-earthquake-points").spec.data.features[0].id, "us1");
  renderer.sync(base);
  assert.equal(map.sources.has("echo-wildfire"), true);
  assert.equal(map.sources.has("echo-plates"), true);
});

test("CAL FIRE conversion retains separate islands and their holes and caches converted features", () => {
  const hole = [[100, 100], [200, 100], [200, 200], [100, 200], [100, 100]];
  const island = [[2000, 0], [2000, 1000], [3000, 1000], [3000, 0], [2000, 0]];
  const shape = { ...polygon, rings: [...polygon.rings, hole, island] };
  const feature = wildfireFeature(shape);
  assert.equal(feature.geometry.type, "MultiPolygon");
  assert.equal(feature.geometry.coordinates.length, 2);
  assert.equal(feature.geometry.coordinates[0].length, 2);
  assert.equal(feature.geometry.coordinates[1].length, 1);
  assert.equal(feature.properties.category, "High");
  assert.equal(feature.geometry.coordinates[0][0][0][0], 0);
  assert.ok(feature.geometry.coordinates[0][0].some(([, latitude]) => Math.abs(latitude - 0.008983) < 0.000001));
  const area = (ring) => ring.slice(1).reduce((sum, [x, y], index) => sum + ring[index][0] * y - x * ring[index][1], 0);
  assert.ok(area(feature.geometry.coordinates[0][0]) > 0);
  assert.ok(area(feature.geometry.coordinates[0][1]) < 0);
  assert.equal(wildfireFeature(shape), feature);
});

test("only namespaced overlay failures are isolated from basemap failures", () => {
  const source = loadComponent("src/lib/map/echo-native-layers.ts", "nativeOverlaySource");
  assert.equal(source({ sourceId: "echo-plates" }), "echo-plates");
  assert.equal(source({ sourceId: "basemap" }), undefined);
  assert.equal(source({ sourceId: 12 }), undefined);
});

test("Layers opens with recent events, optional history controls, hazard sections and no invented risk layers", () => {
  const path = "src/components/echo/echo-layer-panel.tsx";
  const props = { wildfireAvailable: true, showWildfireZones: true, showEarthquakes: true, earthquakesAvailable: true,
    historyFilters: { startDate: "2016-11-17", endDate: "2026-11-17", minimumMagnitude: 4.5, radiusKm: 200 }, onHistoryFilters() {} };
  const recent = renderComponent(path, "EchoLayerPanel", props);
  assert.match(recent, /Fire Risk/); assert.match(recent, /Earthquake Risk/); assert.match(recent, /Flood Risk/);
  assert.match(recent, /checked=""\/>Recent earthquakes/);
  assert.doesNotMatch(recent, /type="date"/);
  assert.match(recent, /No validated flood hazard layer/);
  const historic = renderComponent(path, "EchoLayerPanel", { ...props, historyEnabled: true });
  assert.match(historic, /type="date"/);
  assert.match(historic, /checked=""\/>Earthquake history/);
  assert.match(historic, /History replaces recent records/);
});

test("plate geometry draws as a native line and replaces fallback imagery without losing wildfire or event layers", () => {
  const map = fakeMap(), renderer = createRenderer(map);
  const plateGeometry = { type: "FeatureCollection", features: [{ type: "Feature", id: "1:1",
    properties: { microplate: false }, geometry: { type: "MultiLineString", coordinates: [[[-127, 43], [-126, 44]]] } }] };
  renderer.sync(base);
  renderer.sync({ ...base, plateGeometry });
  assert.equal(map.sources.get("echo-plate-lines").spec.data, plateGeometry);
  assert.equal(map.layers.get("echo-plate-lines").type, "line");
  assert.ok(map.calls.some(([kind, id, key, value]) => kind === "layout" && id === "echo-plates" && key === "visibility" && value === "none"));
  renderer.sync({ ...base, platesVisible: false, plateGeometry });
  assert.ok(map.calls.some(([kind, id, key, value]) => kind === "layout" && id === "echo-plate-lines" && key === "visibility" && value === "none"));
  assert.equal(map.sources.get("echo-earthquake-points").spec.data.features.length, 1);
  assert.equal(map.sources.get("echo-wildfire").spec.data.features.length, 1);
});
