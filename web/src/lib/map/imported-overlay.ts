import type { GeoJSONSource, Map as LibreMap } from "maplibre-gl";
import type { ImportedLayer, ImportSymbol } from "../data/imported-layer";

const sourceId = "echo-upload";
const fill = sourceId + "-fill", line = sourceId + "-line", points = sourceId + "-points";
export const uploadColor = "#713ec1";

export function drawImportSymbol(ctx: CanvasRenderingContext2D, x: number, y: number, symbol: ImportSymbol) {
  ctx.beginPath();
  if (symbol === "square") ctx.rect(x - 6, y - 6, 12, 12);
  else {
    ctx.moveTo(x, y - 8); ctx.lineTo(x + 8, y + 6); ctx.lineTo(x - 8, y + 6); ctx.closePath();
  }
  ctx.fillStyle = uploadColor; ctx.fill();
  ctx.strokeStyle = "white"; ctx.lineWidth = 2; ctx.stroke();
}

function markerImage(map: LibreMap, symbol: ImportSymbol) {
  const id = sourceId + "-" + symbol;
  if (!map.hasImage(id)) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 40;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not draw the layer symbol.");
    ctx.scale(2, 2);
    drawImportSymbol(ctx, 10, 10, symbol);
    map.addImage(id, ctx.getImageData(0, 0, 40, 40), { pixelRatio: 2 });
  }
  return id;
}

export function syncImportedOverlay(map: LibreMap, layer?: ImportedLayer | null, previous?: ImportedLayer | null) {
  if (!layer) {
    for (const id of [points, line, fill]) if (map.getLayer(id)) map.removeLayer(id);
    if (map.getSource(sourceId)) map.removeSource(sourceId);
    return;
  }
  const source = map.getSource(sourceId) as GeoJSONSource | undefined;
  if (!source) map.addSource(sourceId, { type: "geojson", data: layer.data });
  else if (layer.data !== previous?.data) source.setData(layer.data);
  const before = map.getLayer("echo-earthquake-points") ? "echo-earthquake-points" : undefined;
  if (!map.getLayer(fill)) map.addLayer({ id: fill, source: sourceId, type: "fill", filter: ["==", "$type", "Polygon"],
    paint: { "fill-color": uploadColor, "fill-opacity": 0.25 } }, before);
  if (!map.getLayer(line)) map.addLayer({ id: line, source: sourceId, type: "line", filter: ["!=", "$type", "Point"],
    paint: { "line-color": uploadColor, "line-width": 2.5 } }, before);
  const icon = markerImage(map, layer.symbol);
  if (!map.getLayer(points)) map.addLayer({ id: points, source: sourceId, type: "symbol", filter: ["==", "$type", "Point"],
    layout: { "icon-image": icon, "icon-allow-overlap": true, "icon-ignore-placement": true } });
  else if (previous?.symbol !== layer.symbol) map.setLayoutProperty(points, "icon-image", icon);
  for (const id of [fill, line, points]) map.setLayoutProperty(id, "visibility", layer.visible ? "visible" : "none");
}
