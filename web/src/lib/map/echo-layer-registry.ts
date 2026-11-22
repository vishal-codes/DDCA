export type EchoLayerId = "earthquakes" | "wildfire" | "plates";

export type EchoLayerDefinition = {
  id: EchoLayerId;
  title: string;
  source: string;
  sourceUrl: string;
  scope: string;
  status: "live" | "static_map";
  vintage: string;
  description: string;
  legend: string;
  minZoom: number;
  maxSourceZoom?: number;
};

export const ECHO_LAYER_REGISTRY: Record<EchoLayerId, EchoLayerDefinition> = {
  earthquakes: {
    id: "earthquakes", title: "Observed earthquake epicenters", source: "USGS ComCat",
    sourceUrl: "https://earthquake.usgs.gov/fdsnws/event/1/", scope: "Worldwide catalog contributions",
    status: "live", vintage: "Query dates and check time are shown with each result.",
    description: "Recorded earthquake locations. Catalog coverage varies by network and time.",
    legend: "Epicenters are observations, not future shaking forecasts.", minZoom: 0,
  },
  wildfire: {
    id: "wildfire", title: "CAL FIRE wildfire hazard zones", source: "CAL FIRE",
    sourceUrl: "https://osfm.fire.ca.gov/what-we-do/community-wildfire-preparedness-and-mitigation/fire-hazard-severity-zones",
    scope: "California State Responsibility Areas", status: "static_map", vintage: "Effective 2024-04-01",
    description: "Published long-term wildfire hazard zones; they do not show current fires.",
    legend: "Moderate, High and Very High are the source's published categories.", minZoom: 9,
  },
  plates: {
    id: "plates", title: "Tectonic plate boundaries", source: "USGS",
    sourceUrl: "https://earthquake.usgs.gov/arcgis/rest/services/eq/map_plateboundaries/MapServer",
    scope: "Worldwide plate and microplate boundaries", status: "static_map",
    vintage: "Boundary model: Bird (2003); motion model: DeMets and others (2010).",
    description: "Scientific tectonic context. Boundaries do not predict an earthquake or assign local risk.",
    legend: "Lines trace the published plate and microplate boundaries.", minZoom: 0, maxSourceZoom: 11,
  },
};
