export type PointGeometry = { type: "Point"; coordinates: number[] };
export type MultiPolygonGeometry = { type: "MultiPolygon"; coordinates: number[][][][] };
export type MapFeature<G> = { type: "Feature"; id: string | number; properties: Record<string, unknown>; geometry: G };
export type MapFeatureCollection<G> = { type: "FeatureCollection"; features: MapFeature<G>[] };
