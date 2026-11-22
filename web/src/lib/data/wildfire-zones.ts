import { USGS_TOPO, worldSize } from "../map/basemap";
import { isWildfireCategory, type WildfireCategory } from "./wildfire";
import { createWildfireZoneCache } from "./wildfire-zone-cache";

export const WILDFIRE_ZONE_MIN_ZOOM = 9;
export const WEB_MERCATOR_HALF_WORLD = Math.PI * 6378137;

export type MapViewport = { zoom: number; left: number; top: number; width: number; height: number };
type Position = [number, number];
export type WildfirePolygon = { id: number; category: WildfireCategory; rings: Position[][] };

export function wildfireViewportUrl({ zoom, left, top, width, height }: MapViewport) {
  if (zoom < WILDFIRE_ZONE_MIN_ZOOM || width <= 0 || height <= 0) return null;
  const requestZoom = Math.floor(zoom);
  const scale = 2 ** (requestZoom - zoom);
  const world = worldSize(requestZoom);
  const tile = USGS_TOPO.tileSize;
  const metersPerPixel = WEB_MERCATOR_HALF_WORLD * 2 / world;
  const xmin = Math.max(0, (Math.floor(left * scale / tile) - 1) * tile) * metersPerPixel - WEB_MERCATOR_HALF_WORLD;
  const ymin = WEB_MERCATOR_HALF_WORLD - Math.min(world, (Math.ceil((top + height) * scale / tile) + 1) * tile) * metersPerPixel;
  const xmax = Math.min(world, (Math.ceil((left + width) * scale / tile) + 1) * tile) * metersPerPixel - WEB_MERCATOR_HALF_WORLD;
  const ymax = WEB_MERCATOR_HALF_WORLD - Math.max(0, (Math.floor(top * scale / tile) - 1) * tile) * metersPerPixel;
  const query = new URLSearchParams({
    geometry: [xmin, ymin, xmax, ymax].join(","),
    maxAllowableOffset: String(Math.max(10, metersPerPixel)),
  });
  return `/api/echo/wildfire-zones?${query}`;
}

function asRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Invalid wildfire zone geometry.");
  }
  return value as Record<string, unknown>;
}

function readPosition(value: unknown): Position {
  if (!Array.isArray(value) || value.length < 2 || value.length > 4 || !Number.isFinite(value[0]) || !Number.isFinite(value[1])) {
    throw new Error("Invalid wildfire zone coordinates.");
  }
  return [value[0], value[1]];
}

function readRing(value: unknown): Position[] {
  if (!Array.isArray(value) || value.length < 4) throw new Error("Invalid wildfire zone ring.");
  const ring = value.map(readPosition);
  const [x, y] = ring[0];
  const [lastX, lastY] = ring[ring.length - 1];
  if (x !== lastX || y !== lastY) throw new Error("Unclosed wildfire zone ring.");
  return ring;
}

export function readWildfirePolygons(value: unknown): WildfirePolygon[] {
  const result = asRecord(value);
  if ("error" in result || result.exceededTransferLimit === true || !Array.isArray(result.features)) {
    throw new Error("Invalid or incomplete wildfire zone response.");
  }
  if (result.features.length === 0) return [];
  const { wkid, latestWkid } = asRecord(result.spatialReference);
  if (wkid !== 3857 && wkid !== 102100 && latestWkid !== 3857) {
    throw new Error("Unexpected wildfire zone projection.");
  }
  const polygons: WildfirePolygon[] = [];
  for (const feature of result.features) {
    const { attributes, geometry } = asRecord(feature);
    const { OBJECTID: id, FHSZ_Description: category } = asRecord(attributes);
    const { rings } = asRecord(geometry);
    if (typeof id !== "number" || !Number.isSafeInteger(id) || id < 0 || !isWildfireCategory(category) || !Array.isArray(rings)) {
      throw new Error("Invalid wildfire zone category or geometry.");
    }
    if (rings.length > 0) polygons.push({ id, category, rings: rings.map(readRing) });
  }
  return polygons;
}

export async function loadWildfirePolygons(url: string, signal: AbortSignal, request: typeof fetch = fetch) {
  const polygons = new Map<number, WildfirePolygon>();
  const pageUrl = new URL(url, "http://localhost");
  pageUrl.searchParams.set("resultRecordCount", "500");
  for (let page = 0, offset = 0; page < 12; page++) {
    signal.throwIfAborted();
    pageUrl.searchParams.set("resultOffset", String(offset));
    const target = url.startsWith("/") ? `${pageUrl.pathname}${pageUrl.search}` : pageUrl.href;
    const response = await request(target, { signal });
    if (!response.ok) {
      const failure = await response.json().catch(() => null);
      const message = failure && typeof failure === "object" && typeof failure.error === "string" && failure.error.startsWith("CAL FIRE") ? failure.error : `CAL FIRE request failed (${response.status}). Retry zones.`;
      throw new Error(message);
    }
    const result = asRecord(await response.json());
    if ("error" in result) throw new Error("CAL FIRE could not complete this request. Retry zones or zoom in.");
    const rows = readWildfirePolygons({ ...result, exceededTransferLimit: false });
    const previousSize = polygons.size;
    for (const row of rows) polygons.set(row.id, row);
    if (result.exceededTransferLimit !== true) return [...polygons.values()];
    if (!Array.isArray(result.features) || result.features.length === 0 || polygons.size === previousSize) break;
    offset += result.features.length;
  }
  throw new Error("CAL FIRE returned too many zones for this view. Zoom in and retry zones.");
}

export function wildfireLoadMessage(error: unknown) {
  if (error && typeof error === "object" && "name" in error && error.name === "TimeoutError") return "CAL FIRE took too long to respond. Retry zones.";
  if (error instanceof TypeError) return "Could not reach CAL FIRE. Check the connection and retry zones.";
  if (error instanceof Error && error.message.startsWith("CAL FIRE")) return error.message;
  return "CAL FIRE returned geometry that could not be displayed. Retry zones.";
}

const zoneCache = createWildfireZoneCache((url, signal) =>
  loadWildfirePolygons(url, AbortSignal.any([signal, AbortSignal.timeout(30000)])));

export const getWildfirePolygons = zoneCache.read;
export const getCachedWildfirePolygons = zoneCache.getSnapshot;
export const getServerWildfirePolygons = zoneCache.getServerSnapshot;
export const getCachedWildfireViewport = zoneCache.peek;
export const subscribeWildfirePolygons = zoneCache.subscribe;
