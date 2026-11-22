"use client";

import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { MapViewport } from "@/lib/data/wildfire-zones";
import { getCachedPlateTile, getPlateBoundaryTiles, getPlateTile, PLATE_BOUNDARY_SOURCE } from "@/lib/data/plate-boundaries";

export function PlateBoundaryOverlay({ viewport, onIssue }: { viewport: MapViewport; onIssue?: (message: string) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [revision, setRevision] = useState(0);
  const { zoom, left, top, width, height } = viewport;
  const tiles = useMemo(() => getPlateBoundaryTiles({ zoom, left, top, width, height }), [zoom, left, top, width, height]);
  const tileKeys = tiles.map((tile) => tile.key).join(",");
  const issue = useEffectEvent(() => onIssue?.("Some plate tiles could not load. Toggle plate boundaries off and on to retry."));
  useEffect(() => {
    let active = true;
    const requests = tileKeys.split(",").filter(Boolean).map((key) => getPlateTile(key, `${PLATE_BOUNDARY_SOURCE.sourceUrl}/tile/${key}`).then((image) => {
      if (active) setRevision((value) => value + 1);
      return image;
    }));
    Promise.allSettled(requests).then((results) => { if (active && results.some((item) => item.status === "rejected")) issue(); });
    return () => { active = false; };
  }, [tileKeys]);
  useLayoutEffect(() => {
    const context = canvas.current?.getContext("2d");
    if (!canvas.current || !context) return;
    const density = Math.min(window.devicePixelRatio, 2);
    if (canvas.current.width !== Math.round(width * density)) canvas.current.width = Math.round(width * density);
    if (canvas.current.height !== Math.round(height * density)) canvas.current.height = Math.round(height * density);
    context.setTransform(density, 0, 0, density, 0, 0);
    context.clearRect(0, 0, width, height);
    for (const tile of tiles) {
      const image = getCachedPlateTile(tile.key);
      if (image) context.drawImage(image, tile.left, tile.top, tile.size + .5, tile.size + .5);
    }
  }, [tiles, width, height, revision]);
  return <canvas ref={canvas} className="plate-boundary-overlay" aria-hidden="true" />;
}
