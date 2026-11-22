"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { getCachedWildfirePolygons, getCachedWildfireViewport, getServerWildfirePolygons, getWildfirePolygons,
  subscribeWildfirePolygons, wildfireLoadMessage, wildfireViewportUrl, type MapViewport } from "@/lib/data/wildfire-zones";

type Result = { url: string; attempt: number; count?: number; error?: string };

export function useWildfireZones(viewport: MapViewport, enabled = true) {
  const [result, setResult] = useState<Result>();
  const [attempt, setAttempt] = useState(0);
  const url = enabled ? wildfireViewportUrl(viewport) : null;
  const polygons = useSyncExternalStore(subscribeWildfirePolygons, getCachedWildfirePolygons, getServerWildfirePolygons);
  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      getWildfirePolygons(url, controller.signal).then((data) => {
        if (!controller.signal.aborted) setResult({ url, attempt, count: data.length });
      }, (error) => {
        if (!controller.signal.aborted) setResult({ url, attempt, error: wildfireLoadMessage(error) });
      });
    }, getCachedWildfireViewport(url) ? 0 : 150);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [url, attempt]);
  const current = result?.url === url && result.attempt === attempt ? result : undefined;
  const message = !url ? polygons.length ? "Loaded zones shown. Zoom in to load more detail." : "Zoom in to load mapped zones."
    : !current ? polygons.length ? "Loaded zones shown. Loading more detail..." : "Loading mapped zones..."
    : current.error ? `${polygons.length ? "Previously loaded zones shown. " : ""}${current.error}`
    : current.count === 0 ? "No mapped zones in this requested area." : "State Responsibility Areas.";
  return { polygons, message, error: current?.error, retry: () => setAttempt((value) => value + 1) };
}
