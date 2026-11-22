"use client";

import { useEffect, useState } from "react";
import { defaultEarthquakeHistoryFilters, getEarthquakeHistory, type EarthquakeHistory } from "@/lib/data/earthquake-history";
import type { PointSource } from "@/lib/data/echo-point";
import type { WildfirePoint } from "@/lib/data/wildfire";

type HistoryState = { key: string; source: PointSource<EarthquakeHistory>; refresh: number };

export function useEarthquakeHistory(point: WildfirePoint, refresh: number, enabled = true) {
  const [filters, setFilters] = useState(defaultEarthquakeHistoryFilters);
  const [state, setState] = useState<HistoryState>();
  const key = JSON.stringify([point.latitude, point.longitude, filters]);
  const current = state?.key === key ? state : undefined;
  useEffect(() => {
    if (!enabled || (state?.key === key && state.refresh === refresh)) return;
    const controller = new AbortController();
    getEarthquakeHistory(point, filters, controller.signal).then((data) => {
      if (!controller.signal.aborted) setState({ key, refresh, source: { status: "checked", checkedAt: data.checkedAt, data } });
    }, (error: unknown) => {
      if (controller.signal.aborted) return;
      const reason = error instanceof Error ? error.message : "USGS history could not be checked. Try again.";
      setState((previous) => ({ key, refresh, source: previous?.key === key && previous.source.status === "checked"
        ? { ...previous.source, isStale: true, staleReason: "Refresh failed. Showing the last successful history query." }
        : { status: "unavailable", reason } }));
    });
    return () => controller.abort();
  }, [point, filters, refresh, key, enabled, state?.key, state?.refresh]);
  return { filters, setFilters, source: enabled ? current?.source ?? null : null,
    pending: enabled && (!current || current.refresh !== refresh) };
}
