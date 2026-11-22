import { StatusChip } from "@/components/shared/status-chip";
import { EarthquakeHistoryControls } from "./earthquake-history-controls";
import type { EarthquakeHistoryFilters } from "@/lib/data/earthquake-history";
import { ECHO_LAYER_REGISTRY } from "@/lib/map/echo-layer-registry";

export function EchoLayerPanel({ wildfireAvailable, showWildfireZones, setShowWildfireZones, opacity, setOpacity, mapIssue, reload,
  earthquakesAvailable = false, showEarthquakes = false, setShowEarthquakes, showPlates = false, setShowPlates,
  historyEnabled = false, setHistoryEnabled, historyFilters, historyPending = false, onHistoryFilters, onEvidence, importedControls, plateStatus }: {
  plateStatus?: "ready" | "fallback" | "loading";
  importedControls?: React.ReactNode;
  wildfireAvailable: boolean; showWildfireZones: boolean; setShowWildfireZones: (value: boolean) => void;
  opacity: number; setOpacity: (value: number) => void; mapIssue: string | null; reload: () => void;
  earthquakesAvailable?: boolean; showEarthquakes?: boolean; setShowEarthquakes?: (value: boolean) => void;
  showPlates?: boolean; setShowPlates?: (value: boolean) => void;
  historyEnabled?: boolean; setHistoryEnabled?: (value: boolean) => void; historyFilters?: EarthquakeHistoryFilters;
  historyPending?: boolean; onHistoryFilters?: (filters: EarthquakeHistoryFilters) => void; onEvidence?: () => void;
}) {
  return <>
    <h2>Map layers</h2>
    {importedControls}
    <section className="evidence-entry">
      <h3>Fire Risk</h3>
      <StatusChip status={wildfireAvailable ? "static_map" : "not_available"} />
      {wildfireAvailable ? <>
        <label className="checkbox-label"><input type="checkbox" checked={showWildfireZones} onChange={(event) => setShowWildfireZones(event.target.checked)} />CAL FIRE wildfire hazard zones</label>
        <label className="echo-opacity-control">Zone opacity
          <input type="range" min="0" max="100" step="5" value={opacity} disabled={!showWildfireZones} onChange={(event) => setOpacity(Number(event.target.value))} />
        </label>
        <p className="caption">Published long-term hazard in California State Responsibility Areas. This does not show current fires.</p>
      </> : <p className="missing-value">Not enough data. No validated fire hazard layer is connected for this location.</p>}
    </section>
    <section className="evidence-entry">
      <h3>Earthquake Risk</h3>
      <p className="caption">Activity records are observations. A ground-shaking risk model is not connected.</p>
      <label className="checkbox-label"><input type="checkbox" checked={!historyEnabled && showEarthquakes}
        onChange={(event) => { if (event.target.checked) setHistoryEnabled?.(false); setShowEarthquakes?.(event.target.checked); }} />Recent earthquakes (last 30 days)</label>
      {!earthquakesAvailable && !historyEnabled && <p className="missing-value">Not enough data. Recent records could not be checked.</p>}
      <label className="checkbox-label"><input type="checkbox" checked={historyEnabled} onChange={(event) => setHistoryEnabled?.(event.target.checked)} />Earthquake history</label>
      {historyEnabled && historyFilters && onHistoryFilters && <>
        <p className="caption">History replaces recent records in the map and Analysis.</p>
        <EarthquakeHistoryControls filters={historyFilters} pending={historyPending} onApply={onHistoryFilters} />
      </>}
      <label className="checkbox-label"><input type="checkbox" checked={showPlates} onChange={(event) => setShowPlates?.(event.target.checked)} />Tectonic plate boundaries</label>
      {showPlates && plateStatus === "loading" && <p className="caption" role="status">Loading USGS boundary lines...</p>}
      {showPlates && plateStatus === "fallback" && <p className="caption" role="status">Detailed lines are unavailable. Using USGS map images. Toggle this layer to retry.</p>}
      <p className="caption">{ECHO_LAYER_REGISTRY.plates.description} {ECHO_LAYER_REGISTRY.plates.vintage}</p>
      <a className="text-link" href={`${ECHO_LAYER_REGISTRY.plates.sourceUrl}/legend`} target="_blank" rel="noopener noreferrer">USGS boundary types and source legend</a>
    </section>
    <section className="evidence-entry">
      <h3>Flood Risk</h3><StatusChip status="not_available" />
      <p className="missing-value">Not enough data. No validated flood hazard layer is connected for this location.</p>
      {onEvidence && <button className="text-link" type="button" onClick={onEvidence}>Check local government evidence</button>}
    </section>
    {mapIssue && <p role="status">{mapIssue}</p>}
    <button type="button" className="text-link" onClick={reload}>Reload basemap</button>
  </>;
}
