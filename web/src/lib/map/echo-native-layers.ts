import type { GeoJSONSource, GeoJSONSourceSpecification, ExpressionSpecification, Map as LibreMap } from "maplibre-gl";
import type { ObservedEarthquake } from "../data/earthquakes";
import type { WildfirePoint } from "../data/wildfire";
import { PLATE_BOUNDARY_SOURCE } from "../data/plate-boundaries";
import type { PlateGeometry } from "../data/plate-geometry";
import { plateColors, plateWidths } from "./plate-style";
import { wildfireGeoJSON } from "./wildfire-geojson";
import type { WildfirePolygon, MapViewport } from "../data/wildfire-zones";
import { project } from "./basemap";
import type { MapFeatureCollection, PointGeometry } from "./geojson-data";

import { syncImportedOverlay } from "./imported-overlay";
import type { ImportedLayer } from "../data/imported-layer";

export const ECHO_QUAKE_LAYER = "echo-earthquake-points";
const fire = "echo-wildfire";
const plates = "echo-plates";
const plateLines = "echo-plate-lines";

export type NativeLayerState = {
  plateGeometry?: PlateGeometry; night?: boolean;
  imported?: ImportedLayer | null; earthquakes: readonly ObservedEarthquake[]; selectedId: string | null;
  polygons: readonly WildfirePolygon[]; wildfireVisible: boolean; wildfireOpacity: number; platesVisible: boolean;
  colors: { accent: string; text: string; surface: string };
};

export function nativeViewport(map: LibreMap): MapViewport {
  const center = map.getCenter(), container = map.getContainer();
  const zoom = map.getZoom() + 1;
  const pixel = project({ latitude: center.lat, longitude: center.lng }, zoom);
  return { zoom, left: pixel.x - container.clientWidth / 2, top: pixel.y - container.clientHeight / 2,
    width: container.clientWidth, height: container.clientHeight };
}

function pointData(events: readonly (WildfirePoint & { id: string; magnitude: number | null })[]): MapFeatureCollection<PointGeometry> {
  return { type: "FeatureCollection", features: events.map((event) => ({ type: "Feature", id: event.id,
    geometry: { type: "Point", coordinates: [event.longitude, event.latitude] },
    properties: { id: event.id, magnitude: event.magnitude } })) };
}

export function createNativeLayerRenderer(map: LibreMap) {
  let previous: NativeLayerState | undefined;
  let ready = map.isStyleLoaded();
  function source(id: string, data: Exclude<GeoJSONSourceSpecification["data"], string>, changed: boolean, attribution?: string) {
    const current = map.getSource(id) as GeoJSONSource | undefined;
    if (!current) map.addSource(id, { type: "geojson", data, attribution, tolerance: 1 });
    else if (changed) current.setData(data);
  }
  return {
    reset() { previous = undefined; ready = true; },
    suspend() { ready = false; },
    sync(state: NativeLayerState) {
      if (!ready) { if (!map.isStyleLoaded()) return; ready = true; }
      if (map.isMoving()) return;
      if (previous && previous.earthquakes === state.earthquakes && previous.polygons === state.polygons &&
          previous.plateGeometry === state.plateGeometry && previous.night === state.night && previous.imported === state.imported && previous.selectedId === state.selectedId && previous.wildfireVisible === state.wildfireVisible &&
          previous.wildfireOpacity === state.wildfireOpacity && previous.platesVisible === state.platesVisible &&
          previous.colors.accent === state.colors.accent && previous.colors.surface === state.colors.surface && previous.colors.text === state.colors.text) return;
      const label = map.getStyle().layers?.find((layer) => layer.type === "symbol")?.id;
      if (state.wildfireVisible) {
        if (!map.getSource(fire) || previous?.polygons !== state.polygons) {
          source(fire, wildfireGeoJSON(state.polygons), true, "CAL FIRE");
        }
        if (!map.getLayer(fire)) map.addLayer({ id: fire, type: "fill", source: fire,
          paint: { "fill-color": ["match", ["get", "category"], "Moderate", "#ffde3e", "High", "#ff5500", "#ff0000"] } }, label);
        map.setPaintProperty(fire, "fill-opacity", state.wildfireOpacity / 100 * .7);
      }
      if (map.getLayer(fire)) map.setLayoutProperty(fire, "visibility", state.wildfireVisible ? "visible" : "none");
      const useLines = state.platesVisible && !!state.plateGeometry;
      const useTiles = state.platesVisible && !state.plateGeometry;
      if (useLines && state.plateGeometry) {
        if (!map.getSource(plateLines)) map.addSource(plateLines, { type: "geojson", data: state.plateGeometry,
          tolerance: 0.15, maxzoom: 16, attribution: "USGS plate boundaries" });
        else if (previous?.plateGeometry !== state.plateGeometry) (map.getSource(plateLines) as GeoJSONSource).setData(state.plateGeometry);
        if (!map.getLayer(plateLines)) map.addLayer({ id: plateLines, type: "line", source: plateLines,
          layout: { "line-join": "round", "line-cap": "round" },
          paint: { "line-width": ["case", ["==", ["get", "microplate"], true], plateWidths.minor, plateWidths.major] } }, label);
        map.setPaintProperty(plateLines, "line-color", state.night ? plateColors.night : plateColors.light);
      }
      if (map.getLayer(plateLines)) map.setLayoutProperty(plateLines, "visibility", useLines ? "visible" : "none");
      if (useTiles && !map.getSource(plates)) map.addSource(plates, { type: "raster", tileSize: 256,
        tiles: [`${PLATE_BOUNDARY_SOURCE.sourceUrl}/tile/{z}/{y}/{x}`], maxzoom: PLATE_BOUNDARY_SOURCE.maxSourceZoom,
        attribution: "USGS plate boundaries" });
      if (useTiles && !map.getLayer(plates)) map.addLayer({ id: plates, type: "raster", source: plates,
        paint: { "raster-fade-duration": 0 } }, label);
      if (map.getLayer(plates)) map.setLayoutProperty(plates, "visibility", useTiles ? "visible" : "none");
      if (!map.getSource(ECHO_QUAKE_LAYER) || previous?.earthquakes !== state.earthquakes) source(ECHO_QUAKE_LAYER, pointData(state.earthquakes), true, "USGS earthquakes");
      if (!map.getLayer(ECHO_QUAKE_LAYER)) map.addLayer({ id: ECHO_QUAKE_LAYER, type: "circle", source: ECHO_QUAKE_LAYER });
      const selected: ExpressionSpecification = ["==", ["get", "id"], state.selectedId ?? ""];
      map.setPaintProperty(ECHO_QUAKE_LAYER, "circle-radius", ["case", selected, 10, ["interpolate", ["linear"], ["coalesce", ["get", "magnitude"], 3], 0, 4, 8, 9]]);
      map.setPaintProperty(ECHO_QUAKE_LAYER, "circle-color", state.colors.accent);
      map.setPaintProperty(ECHO_QUAKE_LAYER, "circle-stroke-color", ["case", selected, state.colors.text, state.colors.surface]);
      map.setPaintProperty(ECHO_QUAKE_LAYER, "circle-stroke-width", ["case", selected, 3, 1.5]);
      if (state.imported !== previous?.imported) {
        syncImportedOverlay(map, state.imported, previous?.imported);
      }
      previous = state;
    },
  };
}

export function nativeOverlaySource(event: unknown): string | undefined {
  if (event && typeof event === "object" && "sourceId" in event && typeof event.sourceId === "string" && event.sourceId.startsWith("echo-")) return event.sourceId;
  return undefined;
}
