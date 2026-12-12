"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { RegionSearch } from "./region-search";
import { useAppShell } from "./app-shell";
import type { WorkspaceMode } from "@/types/workspace";

export const modeLabels: Record<WorkspaceMode, string> = {
  echo: "Area",
  net: "Trip",
  sera: "Depots",
};

function GlobalEchoSearch() {
  const params = useSearchParams();
  return params.has("latitude") || params.has("longitude") ? <RegionSearch /> : null;
}

export function TopBar() {
  const pathname = usePathname();
  const { regionId, mode: currentMode, openCoverage, clearRegion, navigateMode } = useAppShell();
  return (
    <header className="top-bar">
      <Link href="/" className="brand" onClick={clearRegion} aria-label="SafeEarth home">
        <span className="brand-mark" aria-hidden="true" />SafeEarth
      </Link>
      {pathname === "/echo" ? (
        <Suspense fallback={null}><GlobalEchoSearch /></Suspense>
      ) : pathname !== "/" && <RegionSearch key={regionId} />}
      <nav aria-label="Workspace" className="mode-nav">
        {(["echo", "net", "sera"] as WorkspaceMode[]).map((mode) => (
          <button key={mode} type="button" className={`mode-tab${mode === currentMode ? " is-active" : ""}`} aria-current={mode === currentMode ? "page" : undefined} onClick={() => navigateMode(mode)}>{modeLabels[mode]}</button>
        ))}
      </nav>
      <div className="top-bar-actions">
        <button type="button" className="coverage-trigger" onClick={openCoverage} aria-haspopup="dialog">Data in this area</button>
        <ThemeToggle />
        {/* TODO: Replace with real auth; logged-in state should become an avatar with a dropdown. */}
        <button type="button" className="primary-button sign-in-trigger">Sign in</button>
      </div>
    </header>
  );
}
