"use client";

import { useEffect, useEffectEvent, useMemo, useState } from "react";
import type { Map as LibreMap } from "maplibre-gl";
import { createNativeLayerRenderer, ECHO_QUAKE_LAYER, nativeOverlaySource, nativeViewport, type NativeLayerState } from "@/lib/map/echo-native-layers";
import { useWildfireZones } from "./use-wildfire-zones";
import { WildfireZoneLegend } from "./wildfire-zone-legend";

export function EchoNativeLayers({ map, state, theme, onSelect, onIssue }: {
  map: LibreMap; state: Omit<NativeLayerState, "polygons" | "colors">; theme: string;
  onSelect: (id: string) => void; onIssue: (message: string | null) => void;
}) {
  const [viewport, setViewport] = useState(() => nativeViewport(map));
  const zones = useWildfireZones(viewport, state.wildfireVisible);
  const renderer = useMemo(() => createNativeLayerRenderer(map), [map]);
  const sync = useEffectEvent(() => {
    const style = window.getComputedStyle(map.getContainer());
    renderer.sync({ ...state, polygons: zones.polygons, colors: {
      accent: style.getPropertyValue("--accent").trim(), text: style.getPropertyValue("--text").trim(), surface: style.getPropertyValue("--surface").trim(),
    } });
  });
  const select = useEffectEvent((id: string) => onSelect(id));
  const issue = useEffectEvent((message: string) => onIssue(message));
  useEffect(() => {
    const settled = () => { setViewport(nativeViewport(map)); sync(); };
    const restored = () => { renderer.reset(); settled(); };
    const loading = () => renderer.suspend();
    const clicked = (event: { features?: { properties: Record<string, unknown> | null }[] }) => {
      const id = event.features?.[0]?.properties?.id;
      if (typeof id === "string") select(id);
    };
    const error = (event: unknown) => {
      if (nativeOverlaySource(event)) issue("An overlay could not load completely. Use Reload basemap below to restart its layers. The basemap remains available.");
    };
    const enter = () => { map.getCanvas().style.cursor = "pointer"; };
    const leave = () => { map.getCanvas().style.cursor = ""; };
    map.on("moveend", settled); map.on("resize", settled); map.on("style.load", restored); map.on("idle", sync);
    map.on("styledataloading", loading);
    map.on("click", ECHO_QUAKE_LAYER, clicked); map.on("mouseenter", ECHO_QUAKE_LAYER, enter); map.on("mouseleave", ECHO_QUAKE_LAYER, leave);
    map.on("error", error);
    sync();
    return () => {
      map.off("moveend", settled); map.off("resize", settled); map.off("style.load", restored); map.off("idle", sync);
      map.off("styledataloading", loading);
      map.off("click", ECHO_QUAKE_LAYER, clicked); map.off("mouseenter", ECHO_QUAKE_LAYER, enter); map.off("mouseleave", ECHO_QUAKE_LAYER, leave);
      map.off("error", error);
    };
  }, [map, renderer]);
  useEffect(() => { sync(); }, [state, zones.polygons, theme, renderer]);
  return state.wildfireVisible ? <WildfireZoneLegend message={zones.message} error={zones.error} retry={zones.retry} /> : null;
}
