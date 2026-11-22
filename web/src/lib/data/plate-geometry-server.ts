import { ECHO_LAYER_REGISTRY } from "../map/echo-layer-registry";
import type { PlateGeometry } from "./plate-geometry";

function readPath(value: unknown): number[][][] {
  if (!Array.isArray(value) || value.length < 2) throw new Error("Invalid boundary path.");
  const segments: number[][][] = [];
  let segment: number[][] = [];
  for (const xy of value) {
    if (!Array.isArray(xy) || !Number.isFinite(xy[0]) || !Number.isFinite(xy[1]) ||
        Math.abs(xy[0]) > 180.000001 || Math.abs(xy[1]) > 90) throw new Error("Invalid boundary position.");
    const lon = Math.max(-180, Math.min(180, xy[0])), lat = xy[1];
    const last = segment.at(-1);
    if (last && Math.abs(lon - last[0]) > 180) {
      const edge = last[0] > 0 ? 180 : -180;
      const dx = lon + 2 * edge - last[0];
      const edgeLat = dx === 0 ? last[1] : last[1] + (lat - last[1]) * (edge - last[0]) / dx;
      segment.push([edge, edgeLat]);
      segments.push(segment);
      segment = [[-edge, edgeLat]];
    }
    segment.push([lon, lat]);
  }
  segments.push(segment);
  return segments;
}

async function readLayer(layer: 0 | 1, request: typeof fetch, signal: AbortSignal) {
  const features: PlateGeometry["features"] = [];
  const ids = new Set<number>();
  const pageSize = 250;
  for (let page = 0; page < 40; page++) {
    const params = new URLSearchParams({ where: "1=1", outFields: "OBJECTID,LABEL", returnGeometry: "true",
      outSR: "4326", f: "json", orderByFields: "OBJECTID ASC", resultRecordCount: String(pageSize), resultOffset: String(features.length) });
    const url = ECHO_LAYER_REGISTRY.plates.sourceUrl + "/" + layer + "/query?" + params;
    const response = await request(url, { signal, next: { revalidate: 86400 } });
    if (!response.ok) throw new Error("USGS boundary request failed.");
    const body = await response.json();
    if (body?.error || !Array.isArray(body?.features) || body.features.length > pageSize ||
        (body.spatialReference && body.spatialReference.wkid !== 4326 && body.spatialReference.latestWkid !== 4326)) {
      throw new Error("Invalid boundary response.");
    }
    for (const feature of body.features) {
      const id = feature?.attributes?.OBJECTID;
      const paths = feature?.geometry?.paths;
      if (!Number.isSafeInteger(id) || ids.has(id) || !Array.isArray(paths) || !paths.length) throw new Error("Invalid boundary feature.");
      ids.add(id);
      features.push({ type: "Feature", id: layer + ":" + id,
        properties: { microplate: layer === 0, boundaryType: String(feature.attributes.LABEL ?? "") },
        geometry: { type: "MultiLineString", coordinates: paths.flatMap(readPath) } });
    }
    if (!body.exceededTransferLimit && body.features.length < pageSize && features.length) return features;
    if (!body.features.length) break;
  }
  throw new Error("Incomplete boundary data.");
}

export async function loadPlateGeometry(signal: AbortSignal, request: typeof fetch = fetch): Promise<PlateGeometry> {
  const layers = await Promise.all([readLayer(1, request, signal), readLayer(0, request, signal)]);
  return { type: "FeatureCollection", features: layers.flat() };
}
