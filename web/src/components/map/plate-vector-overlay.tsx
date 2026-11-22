"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import type { PlateGeometry } from "@/lib/data/plate-geometry";
import type { MapViewport } from "@/lib/data/wildfire-zones";
import { project } from "@/lib/map/basemap";
import { plateColors, plateWidths } from "@/lib/map/plate-style";

export function PlateVectorOverlay({ data, viewport, night }: { data: PlateGeometry; viewport: MapViewport; night: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const paths = useMemo(() => {
    const major = new Path2D(), minor = new Path2D();
    for (const feature of data.features) {
      const path = feature.properties.microplate ? minor : major;
      for (const line of feature.geometry.coordinates) {
        line.forEach(([longitude, latitude], index) => {
          const { x, y } = project({ longitude, latitude }, 0);
          if (index === 0) path.moveTo(x, y); else path.lineTo(x, y);
        });
      }
    }
    return [major, minor];
  }, [data]);
  useLayoutEffect(() => {
    const canvas = ref.current, ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const { left, top, zoom, width, height } = viewport;
    const density = window.devicePixelRatio || 1, scale = 2 ** zoom;
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    ctx.setTransform(density * scale, 0, 0, density * scale, -left * density, -top * density);
    ctx.strokeStyle = night ? plateColors.night : plateColors.light;
    ctx.lineJoin = ctx.lineCap = "round";
    paths.forEach((path, index) => {
      ctx.lineWidth = (index === 0 ? plateWidths.major : plateWidths.minor) / scale;
      ctx.stroke(path);
    });
  }, [paths, viewport, night]);
  return <canvas ref={ref} className="plate-boundary-overlay" aria-hidden="true" />;
}
