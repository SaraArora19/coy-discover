"use client";

import { useCallback, useRef, useState } from "react";
import { fetchMatches } from "@/lib/api-client";
import { DeckView } from "./deck-view";
import { MatchesView, type MatchesState } from "./matches-view";

type View = "swipe" | "matches";

/** The Discover tab: the swipe deck and, inside the same tab, the Matches view. */
export function Discover() {
  const [view, setView] = useState<View>("swipe");
  const [matches, setMatches] = useState<MatchesState>({ status: "idle", items: [] });
  const latestRequest = useRef(0);

  const refreshMatches = useCallback(async () => {
    const request = ++latestRequest.current;
    setMatches((m) => ({ ...m, status: "loading" }));
    try {
      const items = await fetchMatches();
      if (request === latestRequest.current) setMatches({ status: "ready", items });
    } catch {
      if (request === latestRequest.current) setMatches((m) => ({ ...m, status: "error" }));
    }
  }, []);

  function show(next: View) {
    setView(next);
    if (next === "matches") void refreshMatches();
  }

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center justify-between gap-4 px-4 pb-2 pt-4">
        <h1 className="text-2xl font-bold tracking-tight">Discover</h1>
        <div role="tablist" aria-label="Discover views" className="flex rounded-full bg-neutral-100 p-1 text-sm font-medium">
          {(["swipe", "matches"] as const).map((v) => (
            <button
              key={v}
              type="button"
              role="tab"
              id={`tab-${v}`}
              aria-selected={view === v}
              aria-controls={`panel-${v}`}
              onClick={() => show(v)}
              className={`rounded-full px-4 py-1.5 transition ${
                view === v ? "bg-white text-neutral-900 shadow-sm" : "text-neutral-500 hover:text-neutral-800"
              }`}
            >
              {v === "swipe" ? "Swipe" : "Matches"}
            </button>
          ))}
        </div>
      </header>

      {/* Both panels stay mounted so the deck keeps its place while viewing matches. */}
      <section id="panel-swipe" role="tabpanel" aria-labelledby="tab-swipe" hidden={view !== "swipe"} className="min-h-0 flex-1">
        <DeckView onMatchesChanged={() => void refreshMatches()} onShowMatches={() => show("matches")} />
      </section>
      <section id="panel-matches" role="tabpanel" aria-labelledby="tab-matches" hidden={view !== "matches"} className="min-h-0 flex-1 overflow-y-auto">
        <MatchesView state={matches} onRetry={() => void refreshMatches()} onKeepSwiping={() => show("swipe")} />
      </section>
    </div>
  );
}
