"use client";

import { AnalysisCard } from "./analysis-card";
import { useEffect, useRef, useState } from "react";
import { EARTHQUAKE_SOURCE, type EarthquakeObservation } from "@/lib/data/earthquakes";
import type { EarthquakeHistory } from "@/lib/data/earthquake-history";
import type { PointSource } from "@/lib/data/echo-point";
import { formatSampleDate } from "@/lib/format-date";
import { DataAgeChip } from "@/components/shared/data-age-chip";

export function EarthquakeFindings({ source, historical = false, selectedId, onSelect, onShowAll }: {
  historical?: boolean; source?: PointSource<EarthquakeObservation>; selectedId?: string | null; onSelect?: (id: string) => void; onShowAll?: () => void;
}) {
  const [page, setPage] = useState(0);
  const selectedRow = useRef<HTMLLIElement>(null);
  useEffect(() => { selectedRow.current?.scrollIntoView({ block: "nearest" }); }, [selectedId]);
  if (!source) return null;
  if (source.status === "unavailable") return <AnalysisCard id="earthquakes" title={historical ? "Historical earthquakes nearby" : "Recent earthquakes nearby"}>
    <p className="missing-value">Not enough data. {source.reason ?? "The catalog could not be checked."}</p>
  </AnalysisCard>;
  const { data } = source;
  const history = "history" in data ? data as EarthquakeHistory : undefined;
  const incomplete = history ? history.truncated || history.partial : data.events.length >= data.limit;
  const pageSize = 5;
  const pages = Math.max(1, Math.ceil(data.events.length / pageSize));
  const currentPage = Math.min(page, pages - 1);
  const visible = data.events.slice(currentPage * pageSize, (currentPage + 1) * pageSize);
  const selected = data.events.find((event) => event.id === selectedId);
  const events = selected && !visible.includes(selected) ? [...visible, selected] : visible;
  return <AnalysisCard id="earthquakes" title={history ? "Historical earthquakes nearby" : "Recent earthquakes nearby"}>
    {history && <p className="caption">Change the period or return to recent earthquakes in Layers.</p>}
    <span className="chip source-tag">Observed</span>
    <p>{incomplete ? "At least " : ""}{data.events.length} events returned.</p>
    <p className="caption">Within {data.radiusKm} km, magnitude {data.minimumMagnitude} and above,
      {" "}since <time dateTime={data.since}>{formatSampleDate(data.since)}</time>
      {history ? <> through <time dateTime={history.until}>{formatSampleDate(history.until)}</time></> : <> (last 30 days)</>} (UTC).</p>
    {history?.reason && <p className="missing-value" role="status">{history.reason}</p>}
    {incomplete && <p className="caption">These results are incomplete. Narrow the period or area, or increase the minimum magnitude. Counts describe returned records only.</p>}
    {data.events.length === 0 ? <p className="missing-value">No matching catalog records were returned for these filters. This does not mean the area has no earthquake hazard.</p>
      : <>
        {onShowAll && <button className="text-link" type="button" onClick={onShowAll}>Show all events on map</button>}
        <ul className="echo-alert-list">
          {events.map((event) => <li key={event.id} ref={event.id === selectedId ? selectedRow : undefined}
            className={event.id === selectedId ? "selected-earthquake" : undefined} aria-current={event.id === selectedId ? "true" : undefined}>
            <a className="text-link" href={event.url} target="_blank" rel="noopener noreferrer">{event.title}</a>
            <p className="caption">USGS. <time dateTime={event.occurredAt}>{formatSampleDate(event.occurredAt)}</time>.</p>
            {typeof event.depthKm === "number" && <p className="caption">Observed depth: about {Math.round(event.depthKm)} km. USGS, same event record and date.</p>}
            {onSelect && <button type="button" className="text-link" aria-pressed={event.id === selectedId}
              onClick={() => onSelect(event.id)}>Show on map</button>}
          </li>)}
        </ul>
        {pages > 1 && <nav className="earthquake-pagination" aria-label="Earthquake results">
          <button type="button" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}>Previous</button>
          <span className="caption">Page {currentPage + 1} of {pages}</span>
          <button type="button" disabled={currentPage === pages - 1} onClick={() => setPage(currentPage + 1)}>Next</button>
        </nav>}
      </>}
    <p className="caption">Checked <DataAgeChip updatedAt={source.checkedAt} isStale={source.isStale} /></p>
    {source.staleReason && <p className="caption">{source.staleReason}</p>}
    {data.catalogUrl
      ? <a className="text-link" href={data.catalogUrl} target="_blank" rel="noopener noreferrer">{EARTHQUAKE_SOURCE.name} - selected area</a>
      : <p>{EARTHQUAKE_SOURCE.name}</p>}
    <p className="caption">Catalog coverage varies by location and period. Recorded events describe history; future shaking hazard needs a separate model.</p>
  </AnalysisCard>;
}
