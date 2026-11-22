"use client";

import { useState } from "react";
import { validateEarthquakeHistoryFilters, type EarthquakeHistoryFilters } from "@/lib/data/earthquake-history";

export function EarthquakeHistoryControls({ filters, pending, onApply }: {
  filters: EarthquakeHistoryFilters; pending: boolean; onApply: (filters: EarthquakeHistoryFilters) => void;
}) {
  const [error, setError] = useState("");
  return <section className="evidence-entry earthquake-history-controls">
    <h3>Earthquake history</h3>
    <p className="caption">Choose a period and area around the selected point. These filters describe recorded activity, not a risk threshold.</p>
    <form key={JSON.stringify(filters)} onSubmit={(event) => {
      event.preventDefault();
      const fields = new FormData(event.currentTarget);
      try {
        const value = validateEarthquakeHistoryFilters({ startDate: fields.get("startDate"), endDate: fields.get("endDate"),
          radiusKm: Number(fields.get("radiusKm")), minimumMagnitude: Number(fields.get("minimumMagnitude")) });
        setError(""); onApply(value);
      } catch (issue) { setError(issue instanceof Error ? issue.message : "Check your history filters."); }
    }}>
      <div className="echo-filter-grid">
        <label className="field-label">From (UTC)<input name="startDate" type="date" defaultValue={filters.startDate} required /></label>
        <label className="field-label">Through (UTC)<input name="endDate" type="date" defaultValue={filters.endDate} required /></label>
        <label className="field-label">Radius (km)<input name="radiusKm" type="number" min="1" max="500" step="1" defaultValue={filters.radiusKm} required /></label>
        <label className="field-label">Minimum magnitude<input name="minimumMagnitude" type="number" min="0" max="10" step="0.1" defaultValue={filters.minimumMagnitude} required /></label>
      </div>
      {error && <p role="alert">{error}</p>}
      <button type="submit" className="primary-button" disabled={pending}>{pending ? "Checking history..." : "Apply history filters"}</button>
    </form>
  </section>;
}
