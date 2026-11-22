import type { ObservedEarthquake } from "@/lib/data/earthquakes";
import type { MapViewport } from "@/lib/data/wildfire-zones";
import { earthquakeMapModel } from "@/lib/map/earthquake-points";
import { formatSampleDate } from "@/lib/format-date";
import { EarthquakeCanvas } from "./earthquake-canvas";

export function EarthquakeMapLayer({ events, viewport, selectedId, onSelect, onShowAll, aboveWildfire = false, isStale = false, checkedAt }: {
  events: readonly ObservedEarthquake[]; viewport: MapViewport; selectedId?: string | null;
  onSelect: (id: string) => void; onShowAll: () => void; aboveWildfire?: boolean; isStale?: boolean; checkedAt?: string;
}) {
  if (!events.length || viewport.width <= 0 || viewport.height <= 0) return null;
  const model = earthquakeMapModel(events, viewport, selectedId);
  return <>
    <div className="earthquake-map-markers" role="group" aria-label="Observed earthquake locations" style={{ zIndex: 3 }}>
      {model.targets.map(({ event, x, y, count }) => {
        const group = count > 1 ? `${count} events nearby. ${event.id === selectedId ? "Selected" : "Newest"} event: ` : "";
        const label = `${group}${event.title}. USGS. ${formatSampleDate(event.occurredAt)}. Select earthquake.${count > 1 ? " Zoom in or use Analysis to explore the other events." : ""}`;
        return <button key={event.id} type="button" className="earthquake-map-marker"
          style={{ left: x, top: y }} aria-label={label} title={label} aria-pressed={selectedId === event.id}
          onClick={(click) => { click.stopPropagation(); onSelect(event.id); }}>
          <span className="earthquake-marker-symbol" aria-hidden="true" />
          <span className="earthquake-marker-label" aria-hidden="true">{count > 1 ? `${count} events` : event.magnitude === null ? "Earthquake" : `M ${event.magnitude.toFixed(1)}`}</span>
        </button>;
      })}
    </div>
    {model.dense && <EarthquakeCanvas points={model.points} viewport={viewport} selectedId={selectedId} />}
    <EarthquakeLegend aboveWildfire={aboveWildfire} isStale={isStale} checkedAt={checkedAt} onShowAll={onShowAll} dense={model.dense} />
  </>;
}

export function EarthquakeLegend({ aboveWildfire = false, isStale = false, checkedAt, onShowAll, dense = false }: {
  aboveWildfire?: boolean; isStale?: boolean; checkedAt?: string; onShowAll: () => void; dense?: boolean;
}) {
  return <section className={`surface-card earthquake-map-legend${aboveWildfire ? " above-wildfire" : ""}${isStale ? " is-stale" : ""}`} aria-label="Earthquake legend" style={{ maxWidth: "calc(100% - 88px)" }}>
      <span className="earthquake-marker-symbol" aria-hidden="true" />
      <div><strong>Observed earthquake epicenters</strong>
        <p className="caption">USGS{checkedAt ? `. Checked ${formatSampleDate(checkedAt)}.` : "."}{isStale ? " May be out of date." : ""}</p>
        {dense && <p className="caption">Use Analysis to explore individual event records.</p>}
      </div>
      <button type="button" className="text-link" onClick={onShowAll}>Show all events</button>
    </section>;
}
