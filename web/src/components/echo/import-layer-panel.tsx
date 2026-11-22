"use client";

import { useRef, useState, type FormEvent } from "react";
import { readLayerFile, type ImportedLayer, type ImportSymbol } from "@/lib/data/imported-layer";

export function ImportedLayerControls({ layer, onChange, onZoom }: {
  layer: ImportedLayer; onChange: (layer: ImportedLayer | null) => void; onZoom: () => void;
}) {
  return <section className="evidence-entry imported-layer-controls">
    <h3>Your map layer</h3>
    <label className="checkbox-label"><input type="checkbox" checked={layer.visible}
      onChange={(event) => onChange({ ...layer, visible: event.target.checked })} />{layer.title}</label>
    <p className="caption">{layer.disaster} | User-provided file: {layer.filename}</p>
    <p className="caption">Map style: purple {layer.symbol} points, lines and shaded areas.</p>
    <div className="layer-actions">
      <button className="text-link" type="button" onClick={onZoom}>Zoom to layer</button>
      <button className="text-link" type="button" onClick={() => onChange(null)}>Remove layer</button>
    </div>
  </section>;
}

export function ImportLayerPanel({ layer, onImport, controls }: {
  layer: ImportedLayer | null; onImport: (layer: ImportedLayer) => void; controls: React.ReactNode;
}) {
  const [error, setError] = useState("");
  const [reading, setReading] = useState(false);
  const details = useRef<HTMLDetailsElement>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const file = values.get("file");
    const title = String(values.get("title") ?? "").trim();
    const disaster = String(values.get("disaster") ?? "").trim();
    if (!(file instanceof File) || !file.size || !title || !disaster) {
      setError("Choose a file and enter a layer title and disaster name."); return;
    }
    setReading(true); setError("");
    try {
      const parsed = await readLayerFile(file);
      if (!form.isConnected) return;
      onImport({ ...parsed, title, disaster, filename: file.name, visible: true, symbol: values.get("symbol") as ImportSymbol });
      form.reset();
      if (details.current) {
        details.current.open = false;
        details.current.querySelector("summary")?.focus();
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "This file could not be read.");
    } finally { setReading(false); }
  }

  return <>
    <details ref={details} className="disclosure-card import-panel">
      <summary>{layer ? "Replace your map layer" : "Upload a map layer"}</summary>
      <p className="caption">Use regional GeoJSON (.geojson or .json) with WGS84 coordinates in longitude, latitude order.
        Points mark sites, lines trace paths and polygons outline areas. Multipart shapes are supported.</p>
      <p className="caption">One layer per visit. Your file stays in this browser tab. Limit 2 MiB, 2,000 shapes and 30,000 positions.</p>
      <a className="text-link" href="/examples/ridgecrest-2019.geojson" download>Download example: 2019 Ridgecrest epicenters (USGS)</a>
      <form onSubmit={submit}>
        <label className="field-label">GeoJSON file<input type="file" name="file" accept=".geojson,.json,application/geo+json,application/json" required /></label>
        <label className="field-label">Layer title<input name="title" placeholder="2019 Ridgecrest epicenters" maxLength={80} required /></label>
        <label className="field-label">Disaster name<input name="disaster" placeholder="Earthquake" maxLength={60} required /></label>
        <label className="field-label">Point symbol<select name="symbol" defaultValue="triangle">
          <option value="triangle">Triangle</option><option value="square">Square</option>
        </select></label>
        {error && <p role="alert">{error}</p>}
        <button type="submit" className="primary-button" disabled={reading}>{reading ? "Reading file..." : layer ? "Replace layer" : "Add layer to map"}</button>
      </form>
    </details>
    {controls}
  </>;
}
