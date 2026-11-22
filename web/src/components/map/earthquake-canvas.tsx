"use client";

import { useLayoutEffect, useRef } from "react";
import type { MapViewport } from "@/lib/data/wildfire-zones";
import { drawEarthquakePoints, type EarthquakeMapPoint } from "@/lib/map/earthquake-points";

export function EarthquakeCanvas({ points, viewport, selectedId }: {
  points: readonly EarthquakeMapPoint[]; viewport: MapViewport; selectedId?: string | null;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const element = canvas.current;
    const context = element?.getContext("2d");
    if (!element || !context) return;
    const density = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.round(viewport.width * density);
    const height = Math.round(viewport.height * density);
    if (element.width !== width) element.width = width;
    if (element.height !== height) element.height = height;
    context.resetTransform();
    context.clearRect(0, 0, width, height);
    context.scale(density, density);
    const style = window.getComputedStyle(element);
    drawEarthquakePoints(context, points, selectedId, {
      accent: style.getPropertyValue("--accent").trim(),
      surface: style.getPropertyValue("--surface").trim(),
      text: style.getPropertyValue("--text").trim(),
    });
  }, [points, viewport, selectedId]);
  return <canvas ref={canvas} className="earthquake-points-canvas" aria-hidden="true"
    style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none", zIndex: 2 }} />;
}
