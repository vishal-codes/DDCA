import { CAL_FIRE_SOURCE, type WildfireCategory } from "@/lib/data/wildfire";

export const WILDFIRE_ZONE_COLORS: Record<WildfireCategory, string> = { Moderate: "#ffde3e", High: "#ff5500", "Very High": "#ff0000" };

export function WildfireZoneLegend({ message, error, retry }: { message: string; error?: string; retry: () => void }) {
  return <section className="surface-card wildfire-zone-legend" aria-label="CAL FIRE wildfire zone legend">
    <h2>Wildfire hazard zones</h2>
    <ul>{Object.entries(WILDFIRE_ZONE_COLORS).map(([category, color]) => <li key={category}>
      <span className="wildfire-zone-swatch" style={{ backgroundColor: color }} aria-hidden="true" />{category}
    </li>)}</ul>
    <p className="caption">CAL FIRE. Effective <time dateTime={CAL_FIRE_SOURCE.effectiveDate}>{CAL_FIRE_SOURCE.effectiveDate}</time>.</p>
    <p className="caption" role="status">{message}</p>
    {error && <button type="button" className="text-link" onClick={retry}>Retry zones</button>}
  </section>;
}
