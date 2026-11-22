import type { EchoPointResult, PointSource } from "./data/echo-point";
import type { EarthquakeHistory, EarthquakeHistoryFilters } from "./data/earthquake-history";
import type { EarthquakeObservation } from "./data/earthquakes";
import type { WildfirePoint } from "./data/wildfire";
import type { GovernmentDiscoveryJob } from "./government/types";
import type { EchoLayerId } from "./map/echo-layer-registry";

export type { EchoLayerId } from "./map/echo-layer-registry";
export type EchoExplorer = {
  point: WildfirePoint;
  result: EchoPointResult | null;
  history: PointSource<EarthquakeHistory> | null;
  earthquakes: PointSource<EarthquakeObservation> | null;
  historyEnabled: boolean;
  setHistoryEnabled: (value: boolean) => void;
  filters: EarthquakeHistoryFilters;
  pending: boolean;
  government?: GovernmentDiscoveryJob;
  selectedId: string | null;
  layers: Record<EchoLayerId, boolean>;
  selectEvent: (id: string | null) => void;
  applyFilters: (filters: EarthquakeHistoryFilters) => void;
  setLayer: (layer: EchoLayerId, visible: boolean) => void;
};
