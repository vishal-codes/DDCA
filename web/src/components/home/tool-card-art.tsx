"use client";

import { useId } from "react";
import type { WorkspaceMode } from "@/types/workspace";

function AreaArt() {
  return (
    <svg viewBox="0 0 344 152" preserveAspectRatio="xMidYMid slice" className="tool-card-svg tool-card-svg-area" aria-hidden="true" focusable="false">
      <rect x="0" y="0" width="344" height="152" className="art-map-land" />
      <path d="M0 104 Q54 90 92 118 T166 152 L0 152 Z" className="art-map-water" />
      <path d="M266 0 Q290 34 344 48 L344 0 Z" className="art-map-water" />

      <path d="M0 36 L344 36 M0 78 L344 78 M0 118 L344 118 M58 0 L58 152 M132 0 L132 152 M214 0 L214 152 M288 0 L288 152" className="art-map-road" />
      <path d="M-12 58 Q88 38 172 64 T356 54" className="art-map-contour" />
      <path d="M-12 94 Q102 72 198 96 T356 84" className="art-map-contour" />
      <path d="M-12 128 Q112 108 220 130 T356 116" className="art-map-contour" />

      <path
        d="M36 26 Q86 14 118 38 Q132 66 94 78 Q46 82 28 54 Z"
        className="art-area-zone art-area-low"
      />
      <path
        d="M150 26 Q226 12 276 46 Q298 92 252 126 Q184 138 146 106 Q124 68 150 26 Z"
        className="art-area-zone art-area-moderate"
      />
      <path
        d="M178 44 Q228 36 254 64 Q264 96 226 110 Q180 114 166 86 Q158 60 178 44 Z"
        className="art-area-zone art-area-high"
      />
      <path
        d="M198 60 Q226 56 238 72 Q238 92 216 96 Q194 96 188 80 Q186 68 198 60 Z"
        className="art-area-zone art-area-extreme"
      />
      <circle cx="213" cy="77" r="4.5" className="art-area-focus" />
    </svg>
  );
}

function TripArt() {
  const maskId = useId();
  const routeD = "M 64 108 C 102 96, 128 46, 174 46 C 222 46, 236 98, 282 88";

  return (
    <svg viewBox="0 0 344 152" preserveAspectRatio="xMidYMid slice" className="tool-card-svg tool-card-svg-trip" aria-hidden="true" focusable="false">
      <defs>
        <mask id={maskId}>
          <path d={routeD} pathLength={100} className="art-trip-mask-path" />
        </mask>
      </defs>
      <rect x="0" y="0" width="344" height="152" className="art-map-land" />
      <path d="M126 0 Q144 54 110 108 T90 152 L58 152 Q78 98 106 50 T92 0 Z" className="art-map-water" />
      <path d="M294 152 Q314 114 344 102 L344 152 Z" className="art-map-water" />

      <path d="M0 44 L344 44 M0 96 L344 96 M84 0 L84 152 M176 0 L176 152 M264 0 L264 152" className="art-map-road" />
      <path d="M-12 72 Q96 58 188 76 T356 66" className="art-map-contour" />

      <path d={routeD} className="art-trip-track" />
      <path d={routeD} className="art-trip-dashed" mask={`url(#${maskId})`} />

      <g className="art-trip-pin art-trip-pin-1" transform="translate(64 108)">
        <circle r="11" className="art-pin-halo" />
        <circle r="6.5" className="art-pin-outer" />
        <circle r="2.6" className="art-pin-inner" />
      </g>
      <g className="art-trip-pin art-trip-pin-2" transform="translate(174 46)">
        <circle r="11" className="art-pin-halo" />
        <circle r="6.5" className="art-pin-outer" />
        <circle r="2.6" className="art-pin-inner" />
      </g>
      <g className="art-trip-pin art-trip-pin-3" transform="translate(282 88)">
        <circle r="11" className="art-pin-halo" />
        <circle r="6.5" className="art-pin-outer" />
        <circle r="2.6" className="art-pin-inner" />
      </g>
    </svg>
  );
}

function DepotsArt() {
  return (
    <svg viewBox="0 0 344 152" preserveAspectRatio="xMidYMid slice" className="tool-card-svg tool-card-svg-depots" aria-hidden="true" focusable="false">
      <rect x="0" y="0" width="344" height="152" className="art-map-land" />
      <path d="M0 0 L68 0 Q50 38 0 56 Z" className="art-map-water" />
      <path d="M276 152 Q302 120 344 108 L344 152 Z" className="art-map-water" />
      <path d="M0 38 L344 38 M0 76 L344 76 M0 114 L344 114 M56 0 L56 152 M114 0 L114 152 M172 0 L172 152 M230 0 L230 152 M288 0 L288 152" className="art-map-road" />

      <circle cx="116" cy="52" r="3" className="art-depot-node art-depot-node-1" />
      <circle cx="228" cy="48" r="3" className="art-depot-node art-depot-node-2" />
      <circle cx="106" cy="104" r="3" className="art-depot-node art-depot-node-3" />
      <circle cx="238" cy="102" r="3" className="art-depot-node art-depot-node-4" />
      <circle cx="144" cy="118" r="2.6" className="art-depot-node art-depot-node-2" />
      <circle cx="200" cy="34" r="2.6" className="art-depot-node art-depot-node-1" />
      <circle cx="76" cy="76" r="2.6" className="art-depot-node art-depot-node-4" />
      <circle cx="268" cy="74" r="2.6" className="art-depot-node art-depot-node-3" />

      <circle cx="172" cy="76" r="24" className="art-depot-idle-ring" />
      <circle cx="172" cy="76" r="26" className="art-depot-steady" />
      <circle cx="172" cy="76" r="68" className="art-depot-ripple art-depot-ripple-1" />
      <circle cx="172" cy="76" r="68" className="art-depot-ripple art-depot-ripple-2" />
      <circle cx="172" cy="76" r="68" className="art-depot-ripple art-depot-ripple-3" />

      <circle cx="172" cy="76" r="24" className="art-depot-static-ring" />
      <circle cx="172" cy="76" r="46" className="art-depot-static-ring" />
      <circle cx="172" cy="76" r="68" className="art-depot-static-ring" />

      <g transform="translate(172 76)">
        <circle r="8.5" className="art-depot-core-ring" />
        <circle r="4.6" className="art-depot-core" />
      </g>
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
