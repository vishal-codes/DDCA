"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import { WEB_MERCATOR_HALF_WORLD, type MapViewport } from "@/lib/data/wildfire-zones";
import { worldSize } from "@/lib/map/basemap";
import { useWildfireZones } from "./use-wildfire-zones";
import { WildfireZoneLegend, WILDFIRE_ZONE_COLORS } from "./wildfire-zone-legend";

export function WildfireZoneOverlay({ viewport, opacity = 55 }: { viewport: MapViewport; opacity?: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const zones = useWildfireZones(viewport);
  const { polygons } = zones;
  const paths = useMemo(() => polygons.map(({ category, rings }) => {
    const path = new Path2D();
    for (const ring of rings) {
      path.moveTo(...ring[0]);
      for (let index = 1; index < ring.length; index++) path.lineTo(...ring[index]);
      path.closePath();
    }
    return { path, color: WILDFIRE_ZONE_COLORS[category] };
  }), [polygons]);

  const { zoom, left, top, width, height } = viewport;
  useLayoutEffect(() => {
    const element = canvas.current;
    const context = element?.getContext("2d");
    if (!element || !context) return;
    const density = Math.min(window.devicePixelRatio, 2);
    const pixelWidth = Math.round(width * density);
    const pixelHeight = Math.round(height * density);
    if (element.width !== pixelWidth) element.width = pixelWidth;
    if (element.height !== pixelHeight) element.height = pixelHeight;
    context.resetTransform();
    context.clearRect(0, 0, pixelWidth, pixelHeight);
    const world = worldSize(zoom);
    const pixelsPerMeter = world / (2 * WEB_MERCATOR_HALF_WORLD);
    context.setTransform(
      pixelsPerMeter * density, 0, 0, -pixelsPerMeter * density,
      (world / 2 - left) * density, (world / 2 - top) * density,
    );
    context.lineWidth = 1 / pixelsPerMeter;
    for (const { path, color } of paths) {
      context.fillStyle = color;
      context.strokeStyle = color;
      context.globalAlpha = opacity / 100 * 0.7;
      context.fill(path, "evenodd");
      context.globalAlpha = opacity / 100;
      context.stroke(path);
    }
  }, [paths, zoom, left, top, width, height, opacity]);

  return <>
    <canvas ref={canvas} className="wildfire-zone-overlay" aria-hidden="true" />
    <WildfireZoneLegend message={zones.message} error={zones.error} retry={zones.retry} />
  </>;
}
