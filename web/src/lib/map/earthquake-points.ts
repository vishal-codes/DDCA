import type { ObservedEarthquake } from "../data/earthquakes";
import type { MapViewport } from "../data/wildfire-zones";
import { project, worldSize } from "./basemap";

export type EarthquakeMapPoint = { event: ObservedEarthquake; x: number; y: number };
export type EarthquakeMapTarget = EarthquakeMapPoint & { count: number };
export const EARTHQUAKE_DOM_THRESHOLD = 100;
export const EARTHQUAKE_MAX_TARGETS = 200;

export function earthquakeMapModel(events: readonly ObservedEarthquake[], viewport: MapViewport, selectedId?: string | null) {
  const points: EarthquakeMapPoint[] = [];
  const dense = events.length > EARTHQUAKE_DOM_THRESHOLD;
  if (viewport.width <= 0 || viewport.height <= 0) return { points, targets: [] as EarthquakeMapTarget[], dense };
  const world = worldSize(viewport.zoom);
  for (const event of events) {
    const position = project(event, viewport.zoom);
    const x = position.x + Math.round((viewport.left + viewport.width / 2 - position.x) / world) * world - viewport.left;
    const y = position.y - viewport.top;
    if (x >= -22 && y >= -22 && x <= viewport.width + 22 && y <= viewport.height + 22) points.push({ event, x, y });
  }
  if (!dense) return { points, targets: points.map((point) => ({ ...point, count: 1 })), dense };
  const cell = Math.max(44, Math.sqrt(viewport.width * viewport.height / EARTHQUAKE_MAX_TARGETS));
  let columns = Math.max(1, Math.floor(viewport.width / cell));
  let rows = Math.max(1, Math.floor(viewport.height / cell));
  while (columns * rows > EARTHQUAKE_MAX_TARGETS) {
    if (columns > rows) columns--; else rows--;
  }
  const groups = new Map<string, EarthquakeMapTarget>();
  for (const point of points) {
    const column = Math.max(0, Math.min(columns - 1, Math.floor(point.x / viewport.width * columns)));
    const row = Math.max(0, Math.min(rows - 1, Math.floor(point.y / viewport.height * rows)));
    const key = `${column}:${row}`;
    const previous = groups.get(key);
    if (!previous) groups.set(key, { ...point, count: 1 });
    else {
      const selected = point.event.id === selectedId;
      const newer = previous.event.id !== selectedId && Date.parse(point.event.occurredAt) > Date.parse(previous.event.occurredAt);
      groups.set(key, { ...(selected || newer ? point : previous), count: previous.count + 1 });
    }
  }
  return { points, targets: [...groups.values()], dense };
}

export function drawEarthquakePoints(context: CanvasRenderingContext2D, points: readonly EarthquakeMapPoint[], selectedId: string | null | undefined,
  colors: { accent: string; surface: string; text: string }) {
  context.beginPath();
  for (const { x, y, event } of points) {
    const size = Math.max(4, Math.min(8, event.magnitude ?? 4));
    context.moveTo(x + size, y);
    context.arc(x, y, size, 0, Math.PI * 2);
    context.closePath();
  }
  context.fillStyle = colors.accent;
  context.strokeStyle = colors.surface;
  context.lineWidth = 1.5;
  context.fill();
  context.stroke();
  const selected = points.find((point) => point.event.id === selectedId);
  if (selected) {
    context.beginPath();
    context.arc(selected.x, selected.y, 13, 0, Math.PI * 2);
    context.strokeStyle = colors.text;
    context.lineWidth = 3;
    context.stroke();
  }
}
