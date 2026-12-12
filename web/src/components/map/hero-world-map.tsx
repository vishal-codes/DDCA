"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { Map as LibreMap, StyleSpecification } from "maplibre-gl";
import { flatBasemapStyle, mapFailure, MAP_WORKER_PATH, openFreeMapStyleUrl, protomapsStyleUrl } from "@/lib/map/basemap";
import { HOME_CAMERA } from "@/lib/map/cameras";
import { useTheme } from "@/components/theme/theme-provider";
import { useAppShell } from "@/components/shell/app-shell";

function ambientBasemapStyle(style: StyleSpecification): StyleSpecification {
  const flat = flatBasemapStyle(style);
  return {
    ...flat,
    layers: flat.layers.filter((layer) => layer.type !== "symbol"),
  };
}

export function HeroWorldMap() {
  const { theme } = useTheme();
  const { previewState } = useAppShell();
  const containerRef = useRef<HTMLDivElement>(null);
  const instanceRef = useRef<LibreMap | null>(null);
  const appliedStyleRef = useRef<string | null>(null);
  const [fallback, setFallback] = useState(false);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);

  const primaryStyle = protomapsStyleUrl(theme, process.env.NEXT_PUBLIC_PROTOMAPS_API_KEY);
  const usingFallback = !primaryStyle || fallback;
  const styleUrl = usingFallback ? openFreeMapStyleUrl(theme) : primaryStyle;
  const disabled = previewState === "offline" || failed;

  const initialStyle = useEffectEvent(() => styleUrl);
  const handleProviderFailure = useEffectEvent((isFallback: boolean) => {
    if (!isFallback) {
      setReady(false);
      setFallback(true);
    } else {
      setFailed(true);
    }
  });

  useEffect(() => {
    if (disabled || !containerRef.current) return;
    let disposed = false;
    let instance: LibreMap | undefined;
    let observer: ResizeObserver | undefined;
    let styleLoaded = false;
    let reportedFailure = false;
    const startStyle = initialStyle();

    import("maplibre-gl")
      .then(({ Map, setWorkerUrl, getVersion }) => {
        if (disposed || !containerRef.current) return;
        setWorkerUrl(`${MAP_WORKER_PATH}?v=${encodeURIComponent(getVersion())}`);
        appliedStyleRef.current = startStyle;
        instance = new Map({
          container: containerRef.current,
          style: startStyle,
          center: [HOME_CAMERA.longitude, HOME_CAMERA.latitude + 4],
          zoom: HOME_CAMERA.zoom,
          minZoom: 1,
          maxZoom: 4,
          pitch: 0,
          maxPitch: 0,
          bearing: 0,
          interactive: false,
          attributionControl: false,
          renderWorldCopies: true,
          fadeDuration: 0,
          transformStyle: (_previous, next) => ambientBasemapStyle(next),
        });
        const activeMap = instance;
        instanceRef.current = activeMap;
        const canvas = activeMap.getCanvas();
        canvas.setAttribute("tabindex", "-1");
        canvas.setAttribute("aria-hidden", "true");

        activeMap.on("style.load", () => {
          styleLoaded = true;
        });
        activeMap.on("load", () => {
          if (!disposed) setReady(true);
        });
        activeMap.on("idle", () => {
          if (!disposed) setReady(true);
        });
        activeMap.on("error", (event) => {
          if (disposed || reportedFailure) return;
          const errorUrl = event.error && "url" in event.error ? event.error.url : undefined;
          const isStyleRequest = typeof appliedStyleRef.current === "string" && errorUrl === appliedStyleRef.current;
          const failure = mapFailure(event.error, styleLoaded && !isStyleRequest, "sourceId" in event);
          if (!failure) return;
          reportedFailure = true;
          if (failure.kind === "provider") {
            handleProviderFailure(usingFallback);
          } else {
            setFailed(true);
          }
        });
        observer = new ResizeObserver(() => {
          activeMap.resize();
        });
        observer.observe(containerRef.current);
      })
      .catch(() => {
        if (!disposed) setFailed(true);
      });

    return () => {
      disposed = true;
      observer?.disconnect();
      instanceRef.current = null;
      appliedStyleRef.current = null;
      instance?.remove();
    };
  }, [disabled, usingFallback]);

  useEffect(() => {
    const activeMap = instanceRef.current;
    if (!activeMap || disabled || styleUrl === appliedStyleRef.current) return;
    appliedStyleRef.current = styleUrl;
    activeMap.setStyle(styleUrl, {
      transformStyle: (_previous, next) => ambientBasemapStyle(next),
    });
  }, [styleUrl, disabled]);

  return (
    <div className="hero-world-map" aria-hidden="true">
      <div className="hero-world-graticule" />
      {!disabled && (
        <div
          ref={containerRef}
          className={`hero-world-map-canvas${ready ? " is-ready" : ""}`}
        />
      )}
      <div className="hero-world-map-scrim" />
      {!disabled && ready && (
        <span className="hero-world-map-attrib">Map data: OpenStreetMap</span>
      )}
    </div>
  );
}
