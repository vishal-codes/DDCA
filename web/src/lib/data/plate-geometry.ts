import type { MapFeatureCollection } from "../map/geojson-data";

export type PlateGeometry = MapFeatureCollection<{ type: "MultiLineString"; coordinates: number[][][] }>;
let cached: Promise<PlateGeometry> | undefined;

export function getPlateGeometry(): Promise<PlateGeometry> {
  cached ??= fetch("/api/echo/plate-boundaries", { signal: AbortSignal.timeout(30000) }).then(async (response) => {
    if (!response.ok) throw new Error("USGS boundary lines are unavailable.");
    const data = await response.json() as PlateGeometry;
    if (data.type !== "FeatureCollection" || !data.features?.length) throw new Error("Missing USGS boundary lines.");
    return data;
  }).catch((error) => { cached = undefined; throw error; });
  return cached;
}
