"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { LayerSpecification, Map as LibreMap, StyleSpecification } from "maplibre-gl";
import { flatBasemapStyle, mapFailure, MAP_WORKER_PATH, openFreeMapStyleUrl, protomapsStyleUrl } from "@/lib/map/basemap";
import { HOME_CAMERA } from "@/lib/map/cameras";
import { useTheme } from "@/components/theme/theme-provider";
import { useAppShell } from "@/components/shell/app-shell";

const HERO_PALETTE = {
  light: {
    land: "#CBD9D4",
    landDetail: "#BDD0CA",
    water: "#173A44",
    waterway: "#24505D",
    boundary: "#4E7883",
    boundaryOpacity: 0.5,
  },
  night: {
    land: "#233F47",
    landDetail: "#2A4B54",
    water: "#09181F",
    waterway: "#14303B",
    boundary: "#4FB7AB",
    boundaryOpacity: 0.42,
  },
} as const;

const HIDDEN_LAYER_RE = /(building|aeroway|railway|highway|road_|tunnel_|bridge_)/i;

function restyleLayer(
  layer: LayerSpecification,
  palette: (typeof HERO_PALETTE)["light" | "night"],
  backgroundIsWater: boolean,
): LayerSpecification {
  const sourceLayer = "source-layer" in layer ? String(layer["source-layer"] ?? "") : "";
  if (layer.type === "background") {
    return {
      ...layer,
      paint: { ...layer.paint, "background-color": backgroundIsWater ? palette.water : palette.land },
    };
  }
  if (layer.type === "fill") {
    if (sourceLayer === "water" || layer.id.includes("water")) {
      return {
        ...layer,
        paint: { ...layer.paint, "fill-color": palette.water, "fill-antialias": true },
      };
    }
    if (sourceLayer === "earth" || layer.id === "earth") {
      return {
        ...layer,
        paint: { ...layer.paint, "fill-color": palette.land, "fill-antialias": true },
      };
    }
    return {
      ...layer,
      paint: { ...layer.paint, "fill-color": palette.landDetail, "fill-opacity": 0.45 },
    };
  }
  if (layer.type === "line") {
    if (sourceLayer === "waterway" || layer.id.includes("water")) {
      return {
        ...layer,
        paint: { ...layer.paint, "line-color": palette.waterway, "line-opacity": 0.45 },
      };
    }
    if (sourceLayer === "boundary" || layer.id.includes("boundary")) {
      return {
        ...layer,
        paint: { ...layer.paint, "line-color": palette.boundary, "line-opacity": palette.boundaryOpacity },
      };
    }
  }
  return layer;
}

function ambientBasemapStyle(style: StyleSpecification, theme: "light" | "night"): StyleSpecification {
  const flat = flatBasemapStyle(style);
  const palette = HERO_PALETTE[theme];
  const backgroundIsWater = flat.layers.some(
    (layer) => layer.id === "earth" || ("source-layer" in layer && layer["source-layer"] === "earth"),
  );
  return {
    ...flat,
    layers: flat.layers
      .filter((layer) => layer.type !== "symbol" && !HIDDEN_LAYER_RE.test(layer.id))
      .map((layer) => restyleLayer(layer, palette, backgroundIsWater)),
  };
}

export function HeroWorldMap() {
  const { theme } = useTheme();
  const { previewState } = useAppShell();
  const containerRef = useRef<HTMLDivElement>(null);
  const instanceRef = useRef<LibreMap | null>(null);
  const appliedKeyRef = useRef<string | null>(null);
  const [fallback, setFallback] = useState(false);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);

  const primaryStyle = protomapsStyleUrl(theme, process.env.NEXT_PUBLIC_PROTOMAPS_API_KEY);
  const usingFallback = !primaryStyle || fallback;
  const styleUrl = usingFallback ? openFreeMapStyleUrl(theme) : primaryStyle;
  const styleKey = `${theme}:${styleUrl}`;
  const disabled = previewState === "offline" || failed;

  const initialConfig = useEffectEvent(() => ({ styleUrl, styleKey, theme }));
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
    const start = initialConfig();

    import("maplibre-gl")
      .then(({ Map, setWorkerUrl, getVersion }) => {
        if (disposed || !containerRef.current) return;
        setWorkerUrl(`${MAP_WORKER_PATH}?v=${encodeURIComponent(getVersion())}`);
        appliedKeyRef.current = start.styleKey;
        instance = new Map({
          container: containerRef.current,
          style: start.styleUrl,
          center: [HOME_CAMERA.longitude, HOME_CAMERA.latitude + 5],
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
          transformStyle: (_previous, next) => ambientBasemapStyle(next, start.theme),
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
          const isStyleRequest = typeof start.styleUrl === "string" && errorUrl === start.styleUrl;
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
      appliedKeyRef.current = null;
      instance?.remove();
    };
  }, [disabled, usingFallback]);

  useEffect(() => {
    const activeMap = instanceRef.current;
    if (!activeMap || disabled || styleKey === appliedKeyRef.current) return;
    appliedKeyRef.current = styleKey;
    activeMap.setStyle(styleUrl, {
      transformStyle: (_previous, next) => ambientBasemapStyle(next, theme),
    });
  }, [styleUrl, styleKey, theme, disabled]);

  return (
    <div className="hero-world-map" aria-hidden="true">
      <div className="hero-world-map-stage">
        {!disabled && (
          <div
            ref={containerRef}
            className={`hero-world-map-canvas${ready ? " is-ready" : ""}`}
          />
        )}
      </div>
      <div className="hero-world-graticule" />
      <div className="hero-world-map-scrim" />
      {!disabled && ready && (
        <span className="hero-world-map-attrib">Map data: OpenStreetMap</span>
      )}
    </div>
  );
}
