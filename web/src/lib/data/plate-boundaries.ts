import type { MapViewport } from "./wildfire-zones";
import { ECHO_LAYER_REGISTRY } from "../map/echo-layer-registry";

export const PLATE_BOUNDARY_SOURCE = ECHO_LAYER_REGISTRY.plates;
export type PlateTile = { key: string; url: string; left: number; top: number; size: number };

// ArcGIS uses tile/level/row/column. The service cache is Web Mercator PNG256.
export function getPlateBoundaryTiles(viewport: MapViewport): PlateTile[] {
  const { zoom, left, top, width, height } = viewport;
  if (![zoom, left, top, width, height].every(Number.isFinite) || width <= 0 || height <= 0) return [];
  const level = Math.max(0, Math.min(PLATE_BOUNDARY_SOURCE.maxSourceZoom!, Math.floor(zoom)));
  const scale = 2 ** (zoom - level);
  const size = 256 * scale;
  const count = 2 ** level;
  const tiles: PlateTile[] = [];
  for (let row = Math.max(0, Math.floor(top / size)); row <= Math.min(count - 1, Math.ceil((top + height) / size) - 1); row++) {
    for (let column = Math.floor(left / size); column <= Math.ceil((left + width) / size) - 1; column++) {
      const wrapped = ((column % count) + count) % count;
      const key = `${level}/${row}/${wrapped}`;
      tiles.push({ key, url: `${PLATE_BOUNDARY_SOURCE.sourceUrl}/tile/${key}`, left: column * size - left, top: row * size - top, size });
    }
  }
  return tiles;
}

export function createPlateTileCache(load: (url: string) => Promise<HTMLImageElement>, limit = 128) {
  const entries = new Map<string, { promise: Promise<HTMLImageElement>; image?: HTMLImageElement }>();
  return {
    peek: (key: string) => entries.get(key)?.image,
    read(key: string, url: string) {
      const found = entries.get(key);
      if (found) { entries.delete(key); entries.set(key, found); return found.promise; }
      if (entries.size >= limit) entries.delete(entries.keys().next().value!);
      const entry: { promise: Promise<HTMLImageElement>; image?: HTMLImageElement } = { promise: Promise.resolve(undefined as never) };
      entries.set(key, entry);
      entry.promise = load(url).then((image) => {
        if (entries.get(key) === entry) entry.image = image;
        return image;
      }, (error) => {
        if (entries.get(key) === entry) entries.delete(key);
        throw error;
      });
      return entry.promise;
    },
  };
}

const cache = createPlateTileCache((url) => new Promise<HTMLImageElement>((resolve, reject) => {
  const image = new Image();
  const timer = setTimeout(() => {
    image.onload = image.onerror = null;
    image.src = "";
    reject(new Error("USGS plate tiles timed out."));
  }, 12000);
  image.onload = () => { clearTimeout(timer); image.onload = image.onerror = null; resolve(image); };
  image.onerror = () => { clearTimeout(timer); image.onload = image.onerror = null; reject(new Error("USGS plate tiles could not load.")); };
  image.src = url;
}));

export const getCachedPlateTile = cache.peek;
export const getPlateTile = cache.read;
