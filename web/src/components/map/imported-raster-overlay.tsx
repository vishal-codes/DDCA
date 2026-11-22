"use client";

import { useEffect, useRef } from "react";
import type { ImportedLayer } from "@/lib/data/imported-layer";
import type { MapViewport } from "@/lib/data/wildfire-zones";
import { project } from "@/lib/map/basemap";
import { drawImportSymbol, uploadColor } from "@/lib/map/imported-overlay";

export function ImportedRasterOverlay({ layer, viewport }: { layer: ImportedLayer; viewport: MapViewport }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, viewport.width, viewport.height);
    function pixel([longitude, latitude]: number[]) {
      const { x, y } = project({ longitude, latitude }, viewport.zoom);
      return { x: x - viewport.left, y: y - viewport.top };
    }
    for (const { geometry } of layer.data.features) {
      if (geometry.type === "Point") {
        const { x, y } = pixel(geometry.coordinates);
        drawImportSymbol(ctx, x, y, layer.symbol);
        continue;
      }
      ctx.beginPath();
      const paths = geometry.type === "LineString" ? [geometry.coordinates] : geometry.coordinates;
      for (const path of paths) {
        for (const [i, position] of path.entries()) {
          const { x, y } = pixel(position);
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        if (geometry.type === "Polygon") ctx.closePath();
      }
      if (geometry.type === "Polygon") {
        ctx.fillStyle = uploadColor; ctx.globalAlpha = 0.25; ctx.fill("evenodd"); ctx.globalAlpha = 1;
      }
      ctx.strokeStyle = uploadColor; ctx.lineWidth = 2.5; ctx.stroke();
    }
  }, [layer, viewport]);
  return <canvas ref={canvas} width={viewport.width} height={viewport.height} className="imported-raster-overlay"
    role="img" aria-label={`Imported layer: ${layer.title}`} />;
}
