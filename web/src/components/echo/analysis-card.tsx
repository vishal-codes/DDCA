"use client";

import { createContext, useContext, type Dispatch, type ReactNode, type SetStateAction } from "react";

export const initialAnalysisCards = {
  location: true,
  alerts: true,
  wildfire: false,
  localContext: false,
  earthquakes: false,
};

type CardState = typeof initialAnalysisCards;
export const AnalysisCardsContext = createContext<{
  expanded: CardState;
  setExpanded: Dispatch<SetStateAction<CardState>>;
} | null>(null);

export function AnalysisCard({ id, title, children }: { id: keyof CardState; title: string; children: ReactNode }) {
  const cards = useContext(AnalysisCardsContext);
  return <details className="disclosure-card" open={(cards?.expanded ?? initialAnalysisCards)[id]}
    onToggle={(event) => {
      const open = event.currentTarget.open;
      cards?.setExpanded((previous) => previous[id] === open ? previous : { ...previous, [id]: open });
    }}>
    <summary><h2>{title}</h2></summary>
    <div className="analysis-card-body">{children}</div>
  </details>;
}
