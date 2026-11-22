"use client";

import { useState } from "react";
import type { Map as LibreMap } from "maplibre-gl";
import type { WildfirePoint } from "@/lib/data/wildfire";
import type { MapViewport } from "@/lib/data/wildfire-zones";
import { openFreeMapStyleUrl, protomapsStyleUrl, unproject, type MapFailureKind } from "@/lib/map/basemap";
import { useTheme } from "@/components/theme/theme-provider";
import { EchoRasterMap } from "./echo-raster-map";
import { MapLibreSurface } from "./maplibre-surface";
import { EchoNativeLayers } from "./echo-native-layers";
import { nativeViewport } from "@/lib/map/echo-native-layers";
import { EarthquakeLegend, EarthquakeMapLayer } from "./earthquake-map-layer";
import type { ObservedEarthquake } from "@/lib/data/earthquakes";
import { PlateVectorOverlay } from "./plate-vector-overlay";
import type { PlateGeometry } from "@/lib/data/plate-geometry";
import { PlateBoundaryOverlay } from "./plate-boundary-overlay";

import type { ImportedLayer } from "@/lib/data/imported-layer";
import { LocationPin } from "./location-pin";
import { ImportedRasterOverlay } from "./imported-raster-overlay";

type Props = {
  plateGeometry: { data?: PlateGeometry; fallback?: boolean };
  imported?: ImportedLayer | null;
  center: WildfirePoint;
  point: WildfirePoint;
  showWildfireZones: boolean;
  wildfireOpacity?: number;
  showPlates?: boolean;
  onPan: (point: WildfirePoint) => void;
  onSelect: (point: WildfirePoint) => void;
  onMapIssue: (message: string | null) => void;
  earthquakes: readonly ObservedEarthquake[];
  selectedEarthquakeId: string | null;
  onEarthquakeSelect: (id: string) => void;
  onShowEarthquakes: () => void;
  earthquakesStale?: boolean;
  earthquakesCheckedAt?: string;
  focusPoints?: readonly WildfirePoint[];
  focusRevision?: number;
  preparing?: boolean;
};

export function EchoBasemap(props: Props) {
  const { theme } = useTheme();
  const [fallbackReason, setFallbackReason] = useState<string | null>(null);
  const [providerFallback, setProviderFallback] = useState(false);
  const [mapAttempt, setMapAttempt] = useState(0);
  const [viewport, setViewport] = useState<MapViewport>();
  const [nativeMap, setNativeMap] = useState<LibreMap | null>(null);
  const { center, point, showWildfireZones, onSelect } = props;
  const configuredStyle = protomapsStyleUrl(theme, process.env.NEXT_PUBLIC_PROTOMAPS_API_KEY);
  const style = providerFallback ? openFreeMapStyleUrl(theme) : configuredStyle ?? openFreeMapStyleUrl(theme);


  function switchToRasterFallback(message: string, kind?: MapFailureKind) {
    props.onMapIssue(message);
    const current = nativeMap ? nativeViewport(nativeMap) : viewport;
    if (current) {
      setViewport(current);
      props.onPan(unproject(current.left + current.width / 2, current.top + current.height / 2, current.zoom));
    }
    if (kind === "provider" && configuredStyle && !providerFallback) {
      setProviderFallback(true);
      setMapAttempt((value) => value + 1);
      return;
    }
    setFallbackReason(message);
  }

  return <section className="regional-map echo-basemap" aria-label="ECHO area map" inert={props.preparing}>
    {fallbackReason ? <EchoRasterMap {...props} initialZoom={viewport?.zoom} onViewport={setViewport} /> : <>
    <MapLibreSurface camera={{ longitude: center.longitude, latitude: center.latitude, zoom: 10 }} style={style} center={center}
      onInstance={setNativeMap} deferSingleClick onSelect={onSelect} onFailure={switchToRasterFallback}
      onReady={() => props.onMapIssue(null)} retryKey={mapAttempt} showStatus={false}
      focusPoints={props.focusPoints} focusRevision={props.focusRevision} focusPadding={showWildfireZones ? 160 : 112} />
    {nativeMap && <LocationPin map={nativeMap} point={point} />}
    {nativeMap && <EchoNativeLayers map={nativeMap} theme={theme} onSelect={props.onEarthquakeSelect} onIssue={props.onMapIssue}
      state={{ imported: props.imported, earthquakes: props.earthquakes, selectedId: props.selectedEarthquakeId,
        wildfireVisible: showWildfireZones, wildfireOpacity: props.wildfireOpacity ?? 55, plateGeometry: props.plateGeometry.data,
        platesVisible: !!(props.showPlates && (props.plateGeometry.data || props.plateGeometry.fallback)), night: theme === "night" }} />}
    {!!props.earthquakes.length && <EarthquakeLegend aboveWildfire={showWildfireZones} isStale={props.earthquakesStale}
      checkedAt={props.earthquakesCheckedAt} onShowAll={props.onShowEarthquakes} />}
    </>}
    {fallbackReason && props.showPlates && viewport && props.plateGeometry.data &&
      <PlateVectorOverlay data={props.plateGeometry.data} viewport={viewport} night={theme === "night"} />}
    {fallbackReason && props.showPlates && viewport && props.plateGeometry.fallback && <PlateBoundaryOverlay viewport={viewport} onIssue={props.onMapIssue} />}
    {fallbackReason && viewport && props.imported?.visible && <ImportedRasterOverlay layer={props.imported} viewport={viewport} />}
    {fallbackReason && viewport && <EarthquakeMapLayer events={props.earthquakes} viewport={viewport} selectedId={props.selectedEarthquakeId}
      onSelect={props.onEarthquakeSelect} onShowAll={props.onShowEarthquakes} aboveWildfire={showWildfireZones}
      isStale={props.earthquakesStale} checkedAt={props.earthquakesCheckedAt} />}
  </section>;
}
