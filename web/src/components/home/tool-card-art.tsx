"use client";

import { useId } from "react";
import type { WorkspaceMode } from "@/types/workspace";

function AreaArt() {
  const clipId = useId();
  return (
    <svg viewBox="0 0 144 76" className="tool-card-svg tool-card-svg-area" aria-hidden="true" focusable="false">
      <defs>
        <clipPath id={clipId}>
          <rect x="1" y="1" width="142" height="74" rx="7" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        <rect x="0" y="0" width="144" height="76" className="art-map-land" />
        <path d="M0 52 Q26 44 42 58 T74 76 L0 76 Z" className="art-map-water" />
        <path d="M108 0 Q120 18 144 24 L144 0 Z" className="art-map-water" />
        <path d="M12 18 L132 18 M28 0 L28 76 M74 0 L74 76 M114 0 L114 76 M0 42 L144 42" className="art-map-road" />
        <path d="M-4 32 Q40 22 72 34 T148 28" className="art-map-contour" />
        <path d="M-4 60 Q48 48 92 58 T148 50" className="art-map-contour" />

        <path
          d="M16 14 Q36 8 50 20 Q56 34 38 40 Q18 42 12 28 Z"
          className="art-area-zone art-area-low"
        />
        <path
          d="M64 14 Q96 8 118 24 Q128 46 108 62 Q78 68 62 52 Q52 34 64 14 Z"
          className="art-area-zone art-area-moderate"
        />
        <path
          d="M76 22 Q98 18 110 32 Q114 48 96 54 Q76 56 70 42 Q66 30 76 22 Z"
          className="art-area-zone art-area-high"
        />
        <path
          d="M84 30 Q96 28 102 36 Q102 45 92 47 Q82 47 80 39 Q79 33 84 30 Z"
          className="art-area-zone art-area-extreme"
        />
        <circle cx="91" cy="38" r="3" className="art-area-focus" />
      </g>
      <rect x="1" y="1" width="142" height="74" rx="7" className="art-map-frame" />
    </svg>
  );
}

function TripArt() {
  const clipId = useId();
  const maskId = useId();
  const routeD = "M 26 54 C 42 48, 52 24, 72 24 C 92 24, 98 48, 118 44";

  return (
    <svg viewBox="0 0 144 76" className="tool-card-svg tool-card-svg-trip" aria-hidden="true" focusable="false">
      <defs>
        <clipPath id={clipId}>
          <rect x="1" y="1" width="142" height="74" rx="7" />
        </clipPath>
        <mask id={maskId}>
          <path
            d={routeD}
            pathLength={100}
            className="art-trip-mask-path"
          />
        </mask>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        <rect x="0" y="0" width="144" height="76" className="art-map-land" />
        <path d="M52 0 Q60 28 46 54 T38 76 L24 76 Q32 50 44 26 T38 0 Z" className="art-map-water" />
        <path d="M0 24 L144 24 M0 52 L144 52 M36 0 L36 76 M96 0 L96 76" className="art-map-road" />

        <path d={routeD} className="art-trip-track" />
        <path d={routeD} className="art-trip-dashed" mask={`url(#${maskId})`} />

        <g className="art-trip-pin art-trip-pin-1" transform="translate(26 54)">
          <circle r="6" className="art-pin-halo" />
          <circle r="4.2" className="art-pin-outer" />
          <circle r="1.7" className="art-pin-inner" />
        </g>
        <g className="art-trip-pin art-trip-pin-2" transform="translate(72 24)">
          <circle r="6" className="art-pin-halo" />
          <circle r="4.2" className="art-pin-outer" />
          <circle r="1.7" className="art-pin-inner" />
        </g>
        <g className="art-trip-pin art-trip-pin-3" transform="translate(118 44)">
          <circle r="6" className="art-pin-halo" />
          <circle r="4.2" className="art-pin-outer" />
          <circle r="1.7" className="art-pin-inner" />
        </g>
      </g>
      <rect x="1" y="1" width="142" height="74" rx="7" className="art-map-frame" />
    </svg>
  );
}

function DepotsArt() {
  const clipId = useId();
  return (
    <svg viewBox="0 0 144 76" className="tool-card-svg tool-card-svg-depots" aria-hidden="true" focusable="false">
      <defs>
        <clipPath id={clipId}>
          <rect x="1" y="1" width="142" height="74" rx="7" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        <rect x="0" y="0" width="144" height="76" className="art-map-land" />
        <path d="M0 19 L144 19 M0 38 L144 38 M0 57 L144 57 M24 0 L24 76 M48 0 L48 76 M72 0 L72 76 M96 0 L96 76 M120 0 L120 76" className="art-map-road" />

        <circle cx="48" cy="26" r="2" className="art-depot-node art-depot-node-1" />
        <circle cx="96" cy="24" r="2" className="art-depot-node art-depot-node-2" />
        <circle cx="44" cy="52" r="2" className="art-depot-node art-depot-node-3" />
        <circle cx="100" cy="52" r="2" className="art-depot-node art-depot-node-4" />
        <circle cx="62" cy="58" r="1.8" className="art-depot-node art-depot-node-2" />
        <circle cx="84" cy="18" r="1.8" className="art-depot-node art-depot-node-1" />

        <circle cx="72" cy="38" r="14" className="art-depot-steady" />
        <circle cx="72" cy="38" r="34" className="art-depot-ripple art-depot-ripple-1" />
        <circle cx="72" cy="38" r="34" className="art-depot-ripple art-depot-ripple-2" />
        <circle cx="72" cy="38" r="34" className="art-depot-ripple art-depot-ripple-3" />

        <circle cx="72" cy="38" r="14" className="art-depot-static-ring" />
        <circle cx="72" cy="38" r="24" className="art-depot-static-ring" />
        <circle cx="72" cy="38" r="34" className="art-depot-static-ring" />

        <g transform="translate(72 38)">
          <circle r="5" className="art-depot-core-ring" />
          <circle r="3" className="art-depot-core" />
        </g>
      </g>
      <rect x="1" y="1" width="142" height="74" rx="7" className="art-map-frame" />
    </svg>
  );
}

export function ToolCardArt({ mode }: { mode: WorkspaceMode }) {
  return (
    <span className="tool-card-art" aria-hidden="true">
      {mode === "echo" ? <AreaArt /> : mode === "net" ? <TripArt /> : <DepotsArt />}
    </span>
  );
}
