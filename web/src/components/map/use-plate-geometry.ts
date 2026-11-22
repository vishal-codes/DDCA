"use client";

import { useEffect, useState } from "react";
import { getPlateGeometry, type PlateGeometry } from "@/lib/data/plate-geometry";

export function usePlateGeometry(enabled: boolean) {
  const [state, setState] = useState<{ data?: PlateGeometry; fallback?: boolean }>({});
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    getPlateGeometry().then(
      (data) => { if (active) setState({ data }); },
      () => { if (active) setState({ fallback: true }); },
    );
    return () => { active = false; };
  }, [enabled]);
  return state;
}
