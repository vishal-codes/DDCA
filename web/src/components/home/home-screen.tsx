"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAppShell } from "@/components/shell/app-shell";
import { RegionSearch, type HeldPlace } from "@/components/shell/region-search";
import { modeLabels } from "@/components/shell/top-bar";
import { REGION_CAMERAS } from "@/lib/map/cameras";
import { workspaceHref } from "@/lib/workspace";
import { HeroWorldMap } from "@/components/map/hero-world-map";
import { ToolCardArt } from "@/components/home/tool-card-art";
import type { WorkspaceMode } from "@/types/workspace";

const tools = [
  { mode: "echo", description: "Risk, alerts, and what to do at a place." },
  { mode: "net", description: "Stops and nearby hazards, then open them in Google Maps." },
  { mode: "sera", description: "Where to stage supplies so more people are reached." },
] as const;

export function HomeScreen() {
  const router = useRouter();
  const { previewState, openMethods } = useAppShell();
  const [held, setHeld] = useState<HeldPlace | null>(null);
  const [showSampleNotice, setShowSampleNotice] = useState(false);

  function openTool(mode: WorkspaceMode) {
    if (mode === "echo") {
      const { latitude, longitude } = held?.place ?? REGION_CAMERAS["los-angeles"];
      router.push(`/echo?latitude=${latitude}&longitude=${longitude}`);
      return;
    }
    const regionId = held ? held.regionId : "los-angeles";
    if (!regionId) {
      setShowSampleNotice(true);
      return;
    }
    router.push(workspaceHref(regionId, mode, previewState));
  }

  return (
    <div className="home-hero">
      <HeroWorldMap />
      <div className="home-hero-content">
        <h1>Check risk, roads and supplies anywhere on Earth</h1>
        <RegionSearch large onHold={(selection) => {
          setHeld(selection);
          setShowSampleNotice(false);
        }} />
        <div className="tool-windows">
          {tools.map(({ mode, description }) => (
            <button key={mode} type="button" className="tool-window surface-card" onClick={() => openTool(mode)}>
              <ToolCardArt mode={mode} />
              <span className="tool-card-body">
                <span className="tool-label">Tool</span>
                <strong>{modeLabels[mode]}</strong>
                <span className="tool-card-desc">{description}</span>
                <span className="tool-card-footer">
                  {mode === "echo" ? (
                    <span className="chip status-chip status-live">
                      <span className="status-icon" aria-hidden="true" />
                      Live sources
                    </span>
                  ) : (
                    <span className="chip neutral-chip">Sample data</span>
                  )}
                  <span className="tool-card-open">
                    Open
                    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" className="tool-card-arrow" aria-hidden="true" focusable="false">
                      <path d="M2.5 7h9M8 3.5 11.5 7 8 10.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </span>
                </span>
              </span>
            </button>
          ))}
        </div>
        <p className="home-status" role="status">
          {showSampleNotice && "Trip and Depots are sample views for Jakarta, Lisbon, and Los Angeles. Open Area for this place, or choose one of those regions."}
        </p>
      </div>
      <footer className="home-footer">
        <p className="home-footer-disclaimer">Not an official source. In an emergency call 911 or your local emergency number.</p>
        <div className="home-footer-meta">
          <span>Map data: OpenStreetMap</span>
          <span className="home-footer-sep" aria-hidden="true" />
          <button type="button" onClick={openMethods} className="home-footer-link" aria-haspopup="dialog">Data and methods</button>
        </div>
      </footer>
    </div>
  );
}
