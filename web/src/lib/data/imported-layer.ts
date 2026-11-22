import type { MapFeature, MapFeatureCollection } from "../map/geojson-data";
import type { WildfirePoint } from "./wildfire";

type Position = [number, number];
export type ImportGeometry =
  | { type: "Point"; coordinates: Position }
  | { type: "LineString"; coordinates: Position[] }
  | { type: "Polygon"; coordinates: Position[][] };

export type ImportSymbol = "triangle" | "square";
export type ImportedLayer = {
  title: string; disaster: string; symbol: ImportSymbol; filename: string;
  data: MapFeatureCollection<ImportGeometry>; extent: WildfirePoint[]; visible: boolean;
};

export const importLimits = { bytes: 2 * 1024 * 1024, features: 2000, positions: 30000 };
function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function list(value: unknown, minimum: number, message: string): unknown[] {
  if (!Array.isArray(value) || value.length < minimum) throw new Error(message);
  return value;
}

export function parseRegionalGeoJSON(text: string): Pick<ImportedLayer, "data" | "extent"> {
  let file: unknown;
  try { file = JSON.parse(text.replace(/^\uFEFF/, "")); }
  catch { throw new Error("The file is not valid JSON."); }
  if (!record(file) || !["Feature", "FeatureCollection"].includes(String(file.type))) {
    throw new Error("Export a GeoJSON Feature or FeatureCollection.");
  }
  const input = file.type === "Feature" ? [file] : list(file.features, 1, "The collection needs at least one feature.");
  const features: MapFeature<ImportGeometry>[] = [];
  let count = 0, west = Infinity, east = -Infinity, north = -Infinity, south = Infinity;
  function position(raw: unknown): Position {
    if (!Array.isArray(raw) || raw.length < 2 || raw.length > 3 || !raw.every(Number.isFinite) ||
        Math.abs(raw[0]) > 180 || Math.abs(raw[1]) > 90) {
      throw new Error("Use WGS84 decimal degrees in longitude, latitude order. An optional third coordinate is accepted.");
    }
    if (++count > importLimits.positions) throw new Error("Simplify the file to 30,000 coordinate positions or fewer.");
    const [x, y] = raw;
    west = Math.min(west, x); east = Math.max(east, x);
    north = Math.max(north, y); south = Math.min(south, y);
    return [x, y];
  }
  function line(raw: unknown) {
    return list(raw, 2, "A line needs at least two positions.").map(position);
  }
  function polygon(raw: unknown) {
    return list(raw, 1, "A polygon needs an outer ring.").map((ring) => {
      const points = list(ring, 4, "A polygon ring needs four positions including the closing position.").map(position);
      const first = points[0], last = points[points.length - 1];
      if (first[0] !== last[0] || first[1] !== last[1]) throw new Error("Close each polygon ring by repeating its first position.");
      return points;
    });
  }
  function append(geometry: ImportGeometry) {
    if (features.length >= importLimits.features) throw new Error("Split the layer into files with at most 2,000 shapes each.");
    features.push({ type: "Feature", id: features.length, properties: {}, geometry });
  }
  for (const item of input) {
    if (!record(item) || item.type !== "Feature" || !record(item.geometry)) throw new Error("Every feature needs a geometry.");
    const geometry = item.geometry;
    if ("crs" in file || "crs" in item || "crs" in geometry) throw new Error("Re-export as RFC 7946 GeoJSON in WGS84 without a legacy CRS.");
    const coords = geometry.coordinates;
    switch (geometry.type) {
      case "Point": append({ type: "Point", coordinates: position(coords) }); break;
      case "LineString": append({ type: "LineString", coordinates: line(coords) }); break;
      case "Polygon": append({ type: "Polygon", coordinates: polygon(coords) }); break;
      case "MultiPoint":
      case "MultiLineString":
      case "MultiPolygon":
        for (const part of list(coords, 1, "Multipart geometry needs at least one part.")) {
          if (geometry.type === "MultiPoint") append({ type: "Point", coordinates: position(part) });
          else if (geometry.type === "MultiLineString") append({ type: "LineString", coordinates: line(part) });
          else append({ type: "Polygon", coordinates: polygon(part) });
        }
        break;
      default: throw new Error("Use point, line or polygon geometries, including multipart versions. Split geometry collections into features.");
    }
  }
  return { data: { type: "FeatureCollection", features }, extent: [{ longitude: west, latitude: south }, { longitude: east, latitude: north }] };
}

export async function readLayerFile(file: File) {
  if (file.size > importLimits.bytes) throw new Error("Choose a GeoJSON file of 2 MiB or less.");
  return parseRegionalGeoJSON(await file.text());
}
