"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { getRegions } from "@/lib/data/regions";
import { getPlaceMatches, type PlaceMatch } from "@/lib/data/places";
import { REGION_CAMERAS } from "@/lib/map/cameras";
import type { RegionId } from "@/types/region";
import { useAppShell } from "./app-shell";

export type HeldPlace = {
  place: Pick<PlaceMatch, "name" | "latitude" | "longitude">;
  regionId: RegionId | null;
};

type RegionSearchProps = {
  large?: boolean;
  onHold?: (selection: HeldPlace | null) => void;
};

const sampleCountries: Record<RegionId, string> = {
  jakarta: "id",
  lisbon: "pt",
  "los-angeles": "us",
};

function sampleRegionForPlace(place: PlaceMatch) {
  const parts = place.name.split(",").map((part) => part.trim().toLowerCase());
  const city = place.jurisdiction?.city?.toLowerCase();
  const names = city ? [parts[0], city] : parts;
  const matches = getRegions().filter((region) => {
    if (place.countryCode && place.countryCode.toLowerCase() !== sampleCountries[region.id]) return false;
    return names.includes(region.name.toLowerCase()) || parts[0] === region.location.toLowerCase();
  });
  return matches.length === 1 ? matches[0].id : null;
}

export function RegionSearch({ large = false, onHold }: RegionSearchProps) {
  const id = useId();
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const activeRequest = useRef<AbortController | null>(null);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [matches, setMatches] = useState<PlaceMatch[]>([]);
  const { regionId, mode, selectRegion } = useAppShell();
  const regions = getRegions();
  const selected = regions.find((region) => region.id === regionId);
  const globalSearch = !!onHold || mode === null || mode === "echo";

  useEffect(() => () => activeRequest.current?.abort(), []);

  function clearResults() {
    activeRequest.current?.abort();
    setLoading(false);
    setMessage("");
    setMatches([]);
  }

  function holdPlace(place: HeldPlace["place"], regionId: RegionId | null) {
    if (input.current) {
      input.current.value = place.name;
      input.current.focus();
    }
    onHold?.({ place, regionId });
  }

  function openPlace(place: PlaceMatch) {
    clearResults();
    if (onHold) {
      holdPlace(place, sampleRegionForPlace(place));
      return;
    }
    router.push(`/echo?latitude=${place.latitude}&longitude=${place.longitude}`);
  }

  async function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const query = String(new FormData(event.currentTarget).get("region") ?? "").trim();
    clearResults();
    onHold?.(null);
    if (!query) {
      setMessage("Enter a place name or address.");
      return;
    }
    if (onHold || !globalSearch) {
      const value = query.toLowerCase();
      const workspaceMatches = regions.filter((region) =>
        region.name.toLowerCase().includes(value) || region.location.toLowerCase().includes(value) ||
        `${region.name}, ${region.location}`.toLowerCase() === value,
      );
      if (workspaceMatches.length === 1) {
        const region = workspaceMatches[0];
        if (onHold) {
          holdPlace({ ...REGION_CAMERAS[region.id], name: `${region.name}, ${region.location}` }, region.id);
        } else selectRegion(region.id);
        return;
      }
      if (!globalSearch) {
        setMessage("Choose Jakarta, Lisbon or Los Angeles for this workspace.");
        return;
      }
    }

    const controller = new AbortController();
    activeRequest.current = controller;
    setLoading(true);
    setMessage("Searching places...");
    try {
      const found = await getPlaceMatches(query, controller.signal);
      if (controller.signal.aborted) return;
      if (found.length === 1) openPlace(found[0]);
      else {
        setMatches(found);
        setMessage(found.length > 1 ? "Choose the matching location." : "No matching place was found. Try a city, region or a fuller address.");
      }
    } catch {
      if (!controller.signal.aborted) setMessage("Place search could not be reached. Try again or choose a point on the map.");
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }

  return (
    <form role="search" aria-label={globalSearch ? "Find a place" : "Change region"}
      className={`region-search${large ? " region-search-large" : ""}`} onSubmit={search}
      onKeyDown={(event) => {
        if (event.key === "Escape" && (onHold || message || matches.length)) {
          event.preventDefault();
          clearResults();
          if (onHold && input.current) {
            input.current.value = "";
            onHold(null);
          }
        }
      }}>
      <label htmlFor={`${id}-input`} className="sr-only">{globalSearch ? "City, region or address" : "City, region or country"}</label>
      <input ref={input} key={regionId ?? "none"} id={`${id}-input`} name="region" type="search"
        list={globalSearch ? undefined : `${id}-options`}
        placeholder={globalSearch ? "Search a city, region or address" : "Choose a workspace region"} autoComplete="off"
        defaultValue={selected ? `${selected.name}, ${selected.location}` : ""}
        aria-describedby={message ? `${id}-status` : undefined}
        aria-controls={matches.length ? `${id}-matches` : undefined}
        onChange={() => { clearResults(); onHold?.(null); }} />
      {!globalSearch && <datalist id={`${id}-options`}>{regions.map((region) =>
        <option key={region.id} value={`${region.name}, ${region.location}`} />,
      )}</datalist>}
      <button type="submit" className={large ? "primary-button" : "search-submit"}
        aria-label="Search places" disabled={loading}>{large ? "Search" : "Go"}</button>
      {(message || matches.length > 0) && <div className="place-search-results">
        <p id={`${id}-status`} className="caption" role="status">{message}</p>
        {matches.length > 0 && <ul id={`${id}-matches`} aria-label="Matching places">
          {matches.map((place) => <li key={place.id}>
            <button type="button" onClick={() => openPlace(place)}>{place.name}</button>
          </li>)}
        </ul>}
      </div>}
    </form>
  );
}
