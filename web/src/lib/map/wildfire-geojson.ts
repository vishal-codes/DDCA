import type { WildfirePolygon } from "../data/wildfire-zones";
import type { MapFeature, MapFeatureCollection, MultiPolygonGeometry } from "./geojson-data";

const radius = 6378137;
type Ring = number[][];
const features = new WeakMap<WildfirePolygon, MapFeature<MultiPolygonGeometry>>();

function area(ring: Ring) {
  let sum = 0;
  for (let i = 0; i < ring.length - 1; i++) sum += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1];
  return sum / 2;
}
function contains(ring: Ring, point: number[]) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > point[1]) !== (yj > point[1]) && point[0] < (xj - xi) * (point[1] - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

// Esri outer rings are clockwise in XY; holes are counterclockwise.
export function wildfireFeature(polygon: WildfirePolygon): MapFeature<MultiPolygonGeometry> {
  const cached = features.get(polygon);
  if (cached) return cached;
  const rings = polygon.rings.filter((ring) => area(ring) !== 0);
  const outers = rings.filter((ring) => area(ring) < 0);
  const groups = (outers.length ? outers : rings).map((ring) => [ring]);
  if (outers.length) for (const hole of rings.filter((ring) => area(ring) > 0)) {
    const containing = groups.filter(([outer]) => contains(outer, hole[0])).sort((a, b) => Math.abs(area(a[0])) - Math.abs(area(b[0])));
    if (containing.length) containing[0].push(hole);
    else groups.push([hole]);
  }
  const feature: MapFeature<MultiPolygonGeometry> = {
    type: "Feature", id: polygon.id, properties: { category: polygon.category },
    geometry: { type: "MultiPolygon", coordinates: groups.map((group) => group.map((ring, index) => {
      const oriented = area(ring) * (index === 0 ? 1 : -1) < 0 ? [...ring].reverse() : ring;
      return oriented.map(([x, y]) => [
      x / radius * 180 / Math.PI, (2 * Math.atan(Math.exp(y / radius)) - Math.PI / 2) * 180 / Math.PI,
      ]);
    })) },
  };
  features.set(polygon, feature);
  return feature;
}

export function wildfireGeoJSON(polygons: readonly WildfirePolygon[]): MapFeatureCollection<MultiPolygonGeometry> {
  return { type: "FeatureCollection", features: polygons.map(wildfireFeature) };
}
