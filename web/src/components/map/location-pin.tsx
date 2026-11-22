"use client";

import { useEffect, useEffectEvent, useRef } from "react";
import type { Map as LibreMap, Marker } from "maplibre-gl";
import type { WildfirePoint } from "@/lib/data/wildfire";

export function LocationPin({ map, point }: { map: LibreMap; point: WildfirePoint }) {
  const marker = useRef<Marker | null>(null);
  const coordinates = useEffectEvent((): [number, number] => [point.longitude, point.latitude]);
  useEffect(() => {
    let active = true;
    void import("maplibre-gl").then(({ Marker }) => {
      if (!active) return;
      const element = document.createElement("span");
      element.className = "echo-location-pin";
      element.setAttribute("role", "img");
      element.setAttribute("aria-label", "Selected location");
      marker.current = new Marker({ element, anchor: "bottom" }).setLngLat(coordinates()).addTo(map);
    });
    return () => { active = false; marker.current?.remove(); marker.current = null; };
  }, [map]);
  useEffect(() => { marker.current?.setLngLat(coordinates()); }, [point]);
  return null;
}
