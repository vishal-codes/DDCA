import { Buffer } from "node:buffer";
import { CAL_FIRE_SOURCE } from "./wildfire";
import { readWildfirePolygons, WEB_MERCATOR_HALF_WORLD } from "./wildfire-zones";

const MAX_PAGE_BYTES = 8 * 1024 * 1024;

export function wildfireZoneSourceUrl(query: URLSearchParams) {
  const allowed = new Set(["geometry", "maxAllowableOffset", "resultOffset", "resultRecordCount"]);
  if ([...query.keys()].some((key) => !allowed.has(key) || query.getAll(key).length !== 1)) throw new Error("Unsupported wildfire viewport parameters.");
  const bounds = (query.get("geometry") ?? "").split(",").map((part) => part.trim() ? Number(part) : NaN);
  if (bounds.length !== 4 || bounds.some((value) => !Number.isFinite(value) || Math.abs(value) > WEB_MERCATOR_HALF_WORLD + 1)) throw new Error("Invalid wildfire viewport bounds.");
  const [xmin, ymin, xmax, ymax] = bounds;
  if (xmin >= xmax || ymin >= ymax || xmax - xmin > 2500000 || ymax - ymin > 2500000) throw new Error("The wildfire viewport is too large. Zoom in.");
  const tolerance = Number(query.get("maxAllowableOffset"));
  const offset = Number(query.get("resultOffset") ?? 0);
  const count = Number(query.get("resultRecordCount") ?? 500);
  if (!Number.isFinite(tolerance) || tolerance < 10 || tolerance > 1000 || !Number.isSafeInteger(offset) || offset < 0 || offset > 5500 || count !== 500) throw new Error("Invalid wildfire detail or page parameters.");
  const parameters = new URLSearchParams({
    where: "1=1", geometry: bounds.join(","), geometryType: "esriGeometryEnvelope", inSR: "3857", outSR: "3857",
    spatialRel: "esriSpatialRelIntersects", outFields: "OBJECTID,FHSZ_Description", returnGeometry: "true",
    returnZ: "false", returnM: "false", orderByFields: "OBJECTID ASC", resultRecordCount: "500", resultOffset: String(offset),
    maxAllowableOffset: String(tolerance), geometryPrecision: "1", cacheHint: "true", f: "json",
  });
  return `${CAL_FIRE_SOURCE.url}/query?${parameters}`;
}

async function readBoundedBody(response: Response) {
  if (Number(response.headers.get("content-length")) > MAX_PAGE_BYTES) throw new Error("CAL FIRE geometry is too large. Zoom in and retry zones.");
  const reader = response.body?.getReader();
  if (!reader) throw new Error("CAL FIRE returned an empty response. Retry zones.");
  const chunks: Buffer[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_PAGE_BYTES) {
      await reader.cancel();
      throw new Error("CAL FIRE geometry is too large. Zoom in and retry zones.");
    }
    chunks.push(Buffer.from(value));
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8")) as Record<string, unknown>;
}

export async function fetchWildfireZonePage(url: string, signal: AbortSignal, request: typeof fetch = fetch) {
  const response = await request(url, { signal, cache: "force-cache", headers: { Accept: "application/json" } });
  if (!response.ok) throw new Error(`CAL FIRE upstream request failed (${response.status}). Retry zones.`);
  const body = await readBoundedBody(response);
  if (!body || typeof body !== "object" || Array.isArray(body) || "error" in body || !Array.isArray(body.features) || body.features.length > 500) throw new Error("CAL FIRE returned an invalid page. Retry zones or zoom in.");
  readWildfirePolygons({ ...body, exceededTransferLimit: false });
  return body;
}
