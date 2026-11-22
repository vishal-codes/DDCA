import type { EarthquakeObservation } from "./earthquakes";
import type { WildfirePoint } from "./wildfire";

export type EarthquakeHistoryFilters = {
  startDate: string;
  endDate: string;
  radiusKm: number;
  minimumMagnitude: number;
};

export type EarthquakeHistory = EarthquakeObservation & {
  history: true;
  until: string;
  checkedAt: string;
  filters: EarthquakeHistoryFilters;
  truncated: boolean;
  partial: boolean;
  reason?: string;
  returnedCount: number;
  pages: number;
};

export function defaultEarthquakeHistoryFilters(checkedAt = new Date().toISOString()): EarthquakeHistoryFilters {
  const end = new Date(checkedAt);
  const start = new Date(checkedAt);
  start.setUTCFullYear(start.getUTCFullYear() - 10);
  return { startDate: start.toISOString().slice(0, 10), endDate: end.toISOString().slice(0, 10), radiusKm: 200, minimumMagnitude: 4.5 };
}

export function validateEarthquakeHistoryFilters(value: unknown, checkedAt = new Date().toISOString()): EarthquakeHistoryFilters {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Enter earthquake history filters.");
  const { startDate, endDate, radiusKm, minimumMagnitude } = value as Record<string, unknown>;
  function validDate(date: unknown): date is string {
    if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
    const timestamp = Date.parse(date);
    return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === date;
  }
  const today = new Date(checkedAt).toISOString().slice(0, 10);
  if (!validDate(startDate) || !validDate(endDate) || startDate < "1900-01-01" || startDate > endDate || endDate > today) {
    throw new Error("Choose dates from 1900 through today, with the start before the end.");
  }
  if (typeof radiusKm !== "number" || !Number.isFinite(radiusKm) || radiusKm < 1 || radiusKm > 500) {
    throw new Error("Choose a radius from 1 to 500 km.");
  }
  if (typeof minimumMagnitude !== "number" || !Number.isFinite(minimumMagnitude) || minimumMagnitude < 0 || minimumMagnitude > 10) {
    throw new Error("Choose a minimum magnitude from 0 to 10.");
  }
  return { startDate, endDate, radiusKm, minimumMagnitude };
}

export async function getEarthquakeHistory(point: WildfirePoint, filters: EarthquakeHistoryFilters, signal: AbortSignal): Promise<EarthquakeHistory> {
  const query = new URLSearchParams({ latitude: String(point.latitude), longitude: String(point.longitude),
    startDate: filters.startDate, endDate: filters.endDate, radiusKm: String(filters.radiusKm), minimumMagnitude: String(filters.minimumMagnitude) });
  const response = await fetch(`/api/echo/earthquakes?${query}`, { signal: AbortSignal.any([signal, AbortSignal.timeout(25000)]), cache: "no-store" });
  if (!response.ok) throw new Error("Earthquake history could not be checked. Try again.");
  return response.json();
}
