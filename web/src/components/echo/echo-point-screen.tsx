"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { ECHO_START_POINT, getEchoPoint, sourceApplies, type EchoPointResult } from "@/lib/data/echo-point";
import { validateWildfirePoint, type WildfirePoint } from "@/lib/data/wildfire";
import type { NwsAlert } from "@/lib/data/nws-alerts";
import type { PanelTab } from "@/types/workspace";
import { LocationChangeDialog } from "./location-change-dialog";
import { usePlateGeometry } from "@/components/map/use-plate-geometry";
import { EchoBasemap } from "@/components/map/echo-basemap";
import { RightPanel } from "@/components/panels/right-panel";
import { NwsFindings, WildfireFindings, NwsBanner } from "./echo-point-findings";
import { NwsAlertDetail } from "./nws-alert-detail";
import { EchoEvidence } from "./echo-evidence";
import { EarthquakeFindings } from "./earthquake-findings";
import { useAppShell } from "@/components/shell/app-shell";
import { GovernmentDiscoveryPanel } from "@/components/government/government-discovery-panel";
import { useGovernmentDiscovery } from "@/components/government/use-government-discovery";
import { EchoLayerPanel } from "./echo-layer-panel";
import { LocalContextFindings } from "./local-context-findings";
import type { ObservedEarthquake } from "@/lib/data/earthquakes";
import { useEarthquakeHistory } from "./use-earthquake-history";
import type { EarthquakeHistoryFilters } from "@/lib/data/earthquake-history";
import type { EchoLayerId } from "@/lib/echo-explorer";

import { ImportLayerPanel, ImportedLayerControls } from "./import-layer-panel";
import type { ImportedLayer } from "@/lib/data/imported-layer";

import { AnalysisCard, AnalysisCardsContext, initialAnalysisCards } from "./analysis-card";

type Lookup = { point: WildfirePoint; refresh: number; result: EchoPointResult | null };
const noEarthquakes: readonly ObservedEarthquake[] = [];

export function EchoPointScreen({ initialPoint = ECHO_START_POINT }: { initialPoint?: WildfirePoint }) {
  const { setEchoCoverage, setEchoExplorer } = useAppShell();
  const [point, setPoint] = useState(initialPoint);
  const [candidate, setCandidate] = useState<WildfirePoint | null>(null);
  const [center, setCenter] = useState(initialPoint);
  const [expanded, setExpanded] = useState(initialAnalysisCards);
  const [tab, setTab] = useState<PanelTab>("Analysis");
  const [lookup, setLookup] = useState<Lookup>();
  const [refresh, setRefresh] = useState(0);
  const [selectedAlert, setSelectedAlert] = useState<NwsAlert | null>(null);
  const [showWildfireZones, setShowWildfireZones] = useState(true);
  const [wildfireOpacity, setWildfireOpacity] = useState(55);
  const [latitude, setLatitude] = useState(String(initialPoint.latitude));
  const [longitude, setLongitude] = useState(String(initialPoint.longitude));
  const [inputError, setInputError] = useState("");
  const [locating, setLocating] = useState(false);
  const [mapIssue, setMapIssue] = useState<string | null>(null);
  const [mapRetry, setMapRetry] = useState(0);
  const [selectedEarthquakeId, setSelectedEarthquakeId] = useState<string | null>(null);
  const [showEarthquakes, setShowEarthquakes] = useState(true);
  const [showPlates, setShowPlates] = useState(false);
  const plateGeometry = usePlateGeometry(showPlates);
  const [historyEnabled, setHistoryEnabledState] = useState(false);
  const [preparedPoint, setPreparedPoint] = useState<WildfirePoint>();
  const [imported, setImported] = useState<ImportedLayer | null>(null);
  const [manualFocus, setManualFocus] = useState<WildfirePoint[]>();
  const [focusRevision, setFocusRevision] = useState(0);
  const collection = useGovernmentDiscovery(point);
  const history = useEarthquakeHistory(point, refresh, historyEnabled);
  const setHistoryFilters = history.setFilters;

  useEffect(() => {
    const controller = new AbortController();
    getEchoPoint(point, controller.signal).then(
      (result) => { if (!controller.signal.aborted) setLookup({ point, refresh, result }); },
      () => {
        if (controller.signal.aborted) return;
        setLookup((previous) => {
          if (!previous || previous.point.latitude !== point.latitude || previous.point.longitude !== point.longitude || !previous.result) {
            return { point, refresh, result: null };
          }
          const { wildfire, alerts, earthquake } = previous.result;
          const staleReason = "Refresh failed. Showing the last successful check.";
          return {
            point, refresh,
            result: {
              wildfire: wildfire.status === "checked" ? { ...wildfire, isStale: true, staleReason } : wildfire,
              alerts: alerts.status === "checked" ? { ...alerts, isStale: true, staleReason } : alerts,
              earthquake: earthquake?.status === "checked" ? { ...earthquake, isStale: true, staleReason } : earthquake,
            },
          };
        });
      },
    );
    return () => controller.abort();
  }, [point, refresh]);

  function selectPoint(value: WildfirePoint) {
    setCandidate(null);
    const selected = { latitude: Number(value.latitude.toFixed(5)), longitude: Number(value.longitude.toFixed(5)) };
    setManualFocus(undefined);
    setInputError("");
    setPoint(selected);
    setLatitude(String(selected.latitude));
    setLongitude(String(selected.longitude));
    setSelectedAlert(null);
    setSelectedEarthquakeId(null);
    setHistoryEnabledState(false);
    setTab("Analysis");
  }

  function locateDevice() {
    if (!navigator.geolocation) {
      setInputError("This browser cannot provide a location. Click the map or enter coordinates.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      const selected = { latitude: coords.latitude, longitude: coords.longitude };
      selectPoint(selected);
      setCenter(selected);
      setLocating(false);
    }, () => {
      setInputError("Your location could not be read. Click the map or enter coordinates.");
      setLocating(false);
    }, { timeout: 10000, maximumAge: 60000 });
  }

  function submitPoint(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      const selected = validateWildfirePoint(latitude.trim() ? Number(latitude) : NaN, longitude.trim() ? Number(longitude) : NaN);
      setCenter(selected);
      selectPoint(selected);
    } catch {
      setInputError("Enter a valid latitude and longitude in decimal degrees.");
    }
  }

  const completed = lookup?.point === point;
  const refreshing = completed && lookup.refresh !== refresh;
  const result = completed ? lookup.result : null;
  const alerts = result?.alerts;
  const firstAlert = alerts?.status === "checked" ? alerts.data[0] : undefined;
  const pending = !completed || refreshing;
  const wildfireAvailable = sourceApplies(result?.wildfire);
  const preparing = preparedPoint !== point || pending || collection.searching;
  if (!pending && !collection.searching && !history.pending && preparedPoint !== point) setPreparedPoint(point);
  const sourceFailure = result && [result.alerts, result.wildfire, result.earthquake].some((source) =>
    source && sourceApplies(source) && (source.status === "unavailable" || source.isStale));
  const earthquakeSource = historyEnabled ? history.source : result?.earthquake;
  const earthquakes = earthquakeSource?.status === "checked" ? earthquakeSource.data.events : noEarthquakes;
  const focusPoints = useMemo(() => {
    const selected = earthquakes.find((event) => event.id === selectedEarthquakeId);
    return showEarthquakes && earthquakes.length ? selected ? [selected] : [point, ...earthquakes] : undefined;
  }, [earthquakes, point, selectedEarthquakeId, showEarthquakes]);

  const selectEarthquake = useCallback((id: string | null) => {
    setManualFocus(undefined);
    setExpanded((previous) => previous.earthquakes ? previous : { ...previous, earthquakes: true });
    setSelectedEarthquakeId(id);
    setShowEarthquakes(true);
    setFocusRevision((value) => value + 1);
    setTab("Analysis");
  }, []);

  const applyFilters = useCallback((filters: EarthquakeHistoryFilters) => {
    setManualFocus(undefined);
    setHistoryEnabledState(true);
    setHistoryFilters(filters);
    setSelectedEarthquakeId(null);
    setShowEarthquakes(true);
    setFocusRevision((value) => value + 1);
  }, [setHistoryFilters]);

  const setHistoryEnabled = useCallback((value: boolean) => {
    setManualFocus(undefined);
    setHistoryEnabledState(value);
    setShowEarthquakes(true);
    setSelectedEarthquakeId(null);
    setFocusRevision((revision) => revision + 1);
  }, []);

  const setLayer = useCallback((layer: EchoLayerId, visible: boolean) => {
    if (layer === "earthquakes") setShowEarthquakes(visible);
    if (layer === "plates") setShowPlates(visible);
    if (layer === "wildfire") setShowWildfireZones(visible);
  }, []);

  useEffect(() => {
    setEchoExplorer({ point, result, history: history.source, earthquakes: earthquakeSource ?? null,
      historyEnabled, setHistoryEnabled, filters: history.filters, pending: preparing || history.pending,
      government: collection.job, selectedId: selectedEarthquakeId,
      layers: { earthquakes: showEarthquakes, wildfire: wildfireAvailable && showWildfireZones, plates: showPlates },
      selectEvent: selectEarthquake, applyFilters, setLayer });
  }, [point, result, history.source, history.filters, history.pending, historyEnabled, setHistoryEnabled, earthquakeSource, preparing, collection.job, selectedEarthquakeId,
    showEarthquakes, wildfireAvailable, showWildfireZones, showPlates, selectEarthquake, applyFilters, setLayer, setEchoExplorer]);

  useEffect(() => () => setEchoExplorer(null), [setEchoExplorer]);

  useEffect(() => {
    setEchoCoverage({ point, result: result ? { ...result, ...(earthquakeSource ? { earthquake: earthquakeSource } : {}) } : null, pending: preparing || history.pending });
  }, [point, result, earthquakeSource, history.pending, preparing, setEchoCoverage]);

  useEffect(() => () => setEchoCoverage(null), [setEchoCoverage]);

  function zoomToImport(layer: ImportedLayer) {
    setImported(layer.visible ? layer : { ...layer, visible: true });
    setManualFocus(layer.extent);
    setFocusRevision((value) => value + 1);
  }

  const importedControls = imported && <ImportedLayerControls layer={imported} onZoom={() => zoomToImport(imported)}
    onChange={(next) => { setImported(next); if (!next) setManualFocus(undefined); }} />;

  return <div className="echo-point-screen">
    <h1 className="sr-only">Area location analysis</h1>
    {alerts?.status === "checked" && firstAlert && <NwsBanner alert={firstAlert} checkedAt={alerts.checkedAt}
      isStale={alerts.isStale} staleReason={alerts.staleReason} onAlert={() => setSelectedAlert(firstAlert)} />}
    <div className="workspace-grid">
      <div className="echo-map-stage" aria-busy={preparing}>
        <EchoBasemap key={mapRetry} center={center} point={point} showWildfireZones={wildfireAvailable && showWildfireZones} wildfireOpacity={wildfireOpacity}
          plateGeometry={plateGeometry} showPlates={showPlates} imported={imported}
          earthquakes={showEarthquakes ? earthquakes : noEarthquakes} selectedEarthquakeId={selectedEarthquakeId}
          onEarthquakeSelect={selectEarthquake} onShowEarthquakes={() => selectEarthquake(null)} focusPoints={manualFocus ?? focusPoints}
          focusRevision={focusRevision} preparing={preparing}
          earthquakesStale={earthquakeSource?.status === "checked" && earthquakeSource.isStale}
          earthquakesCheckedAt={earthquakeSource?.status === "checked" ? earthquakeSource.checkedAt : undefined}
          onPan={setCenter} onSelect={(next) => {
            if (next.latitude.toFixed(5) !== point.latitude.toFixed(5) || next.longitude.toFixed(5) !== point.longitude.toFixed(5)) setCandidate(next);
          }} onMapIssue={setMapIssue} />
        {preparing && <div className="echo-location-loading" role="status">
          <h2>Preparing this location</h2>
          <p>Checking recent earthquakes, local alerts and relevant government evidence.</p>
          <p className="caption">The map will appear when the check finishes. Missing coverage stays visible.</p>
        </div>}
      </div>
      <RightPanel tab={tab} onTab={setTab} regionId="los-angeles"
        layersContent={<EchoLayerPanel importedControls={<ImportLayerPanel layer={imported} onImport={zoomToImport} controls={importedControls} />}
          wildfireAvailable={wildfireAvailable} showWildfireZones={showWildfireZones}
          setShowWildfireZones={setShowWildfireZones} opacity={wildfireOpacity} setOpacity={setWildfireOpacity}
          earthquakesAvailable={earthquakeSource?.status === "checked"} showEarthquakes={showEarthquakes} setShowEarthquakes={setShowEarthquakes}
          showPlates={showPlates} setShowPlates={setShowPlates} plateStatus={plateGeometry.fallback ? "fallback" : plateGeometry.data ? "ready" : "loading"}
          historyEnabled={historyEnabled} setHistoryEnabled={setHistoryEnabled} historyFilters={history.filters}
          historyPending={history.pending} onHistoryFilters={applyFilters} onEvidence={() => setTab("Evidence")}
          mapIssue={mapIssue} reload={() => { setMapIssue(null); setMapRetry((value) => value + 1); }} />}
        evidenceContent={<><EchoEvidence result={result} history={history.source} /><GovernmentDiscoveryPanel collection={collection} /></>}
        notesIntro="Official alerts and orders take priority. Notes apply to this visit.">
        {preparing ? <section aria-live="polite">
          <h2>Preparing this location</h2>
          <p>Waiting for all configured source checks.</p>
          <ul className="echo-alert-list">
            <li>Local alerts and published hazard: {pending ? "checking..." : "check finished"}</li>
            <li>USGS earthquake records: {pending || history.pending ? "checking..." : "check finished"}</li>
            <li>Government evidence: {collection.searching ? "checking..." : "check finished"}</li>
          </ul>
          <p className="caption">Failed checks appear as coverage gaps. They never mean there is no hazard.</p>
        </section> : <AnalysisCardsContext.Provider value={{ expanded, setExpanded }}><div className="echo-analysis">
        <AnalysisCard id="location" title="Location analysis">
          <p className="caption">Click the map or enter coordinates to check this location.</p>
          <form className="echo-point-form" onSubmit={submitPoint}>
            <div>
              <label className="field-label">Latitude<input name="latitude" type="number" min="-90" max="90" step="any" required value={latitude} onChange={(event) => setLatitude(event.target.value)} /></label>
              <label className="field-label">Longitude<input name="longitude" type="number" min="-180" max="180" step="any" required value={longitude} onChange={(event) => setLongitude(event.target.value)} /></label>
            </div>
            {inputError && <p role="alert">{inputError}</p>}
            <button className="primary-button" type="submit">Check location</button>
            <button className="text-link" type="button" disabled={refreshing || collection.searching}
              onClick={() => { setRefresh((value) => value + 1); collection.retry(); }}>
              {refreshing ? "Refreshing..." : "Refresh data"}
            </button>
            <div className="echo-point-actions">
              <button type="button" className="text-link" onClick={() => { setManualFocus([point]); }}>Show selected location</button>
              <button type="button" className="text-link" disabled={locating} onClick={locateDevice}>
                {locating ? "Finding your location..." : "Use device location"}
              </button>
            </div>
          </form>
        </AnalysisCard>
        {result && <NwsFindings alerts={result.alerts} onAlert={setSelectedAlert} />}
        {history.pending && <p role="status" className="caption">Checking the historical catalog...</p>}
        {earthquakeSource && <EarthquakeFindings key={`${point.latitude},${point.longitude},${historyEnabled ? JSON.stringify(history.filters) : "recent"}`} source={earthquakeSource}
          historical={historyEnabled} selectedId={selectedEarthquakeId} onSelect={selectEarthquake} onShowAll={() => selectEarthquake(null)} />}
        {result && <WildfireFindings wildfire={result.wildfire} />}
        <LocalContextFindings collection={collection} onEvidence={() => setTab("Evidence")} />
        {!result && <p role="status" className="missing-value">Not enough data. The location lookup could not be reached.</p>}
        {sourceFailure && <p className="caption" role="status">Some connected sources are unavailable or out of date. See Evidence for source status and dates.</p>}
        {result?.alerts.status === "unavailable" && result.alerts.outOfCoverage &&
          <p className="caption">Current local alert coverage has not been verified. Check the issuing local authority for active notices.</p>}
        </div></AnalysisCardsContext.Provider>}
      </RightPanel>
    </div>
    {candidate && <LocationChangeDialog candidate={candidate} onCancel={() => setCandidate(null)} onConfirm={selectPoint} />}
    {selectedAlert && <NwsAlertDetail alert={selectedAlert} onClose={() => setSelectedAlert(null)} />}
  </div>;
}
