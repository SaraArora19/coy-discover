"use client";

import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { HeartIcon, XIcon } from "@/components/icons";
import { fetchFeed, postSwipe, type SwipeOutcome } from "@/lib/api-client";
import type { PublicProfile, SwipeAction } from "@/shared/api-types";
import { canSwipe, deckReducer, initialDeckState } from "./deck-state";
import { MatchDialog } from "./match-dialog";
import { SwipeCard, type SwipeCardHandle } from "./swipe-card";

type Props = {
  /** A swipe may have created a match: refresh the matches list. */
  onMatchesChanged(): void;
  onShowMatches(): void;
};

function announcementFor(profile: PublicProfile, action: SwipeAction, outcome: SwipeOutcome): string {
  if (outcome.kind === "failed") return "";
  if (outcome.kind === "matched") return `It's a match with ${profile.name}!`;
  return action === "like" ? `You liked ${profile.name}.` : `You passed on ${profile.name}.`;
}

export function DeckView({ onMatchesChanged, onShowMatches }: Props) {
  const [state, dispatch] = useReducer(deckReducer, initialDeckState);
  const topCard = useRef<SwipeCardHandle>(null);
  /** Synchronous guard: blocks a second input in the same frame, before state updates. */
  const inFlight = useRef(false);
  const [announcement, setAnnouncement] = useState("");

  const load = useCallback(async () => {
    try {
      dispatch({ type: "load_ok", profiles: await fetchFeed() });
    } catch {
      dispatch({ type: "load_failed" });
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function retryLoad() {
    dispatch({ type: "load_start" });
    void load();
  }

  /** Start a swipe on the top card. Returns false if input is blocked. */
  function startSwipe(action: SwipeAction): boolean {
    const top = state.profiles[0];
    if (inFlight.current || !top || !canSwipe(state)) return false;
    inFlight.current = true;
    dispatch({ type: "swipe_start", profileId: top.id, action });
    void finishSwipe(top, action);
    return true;
  }

  async function finishSwipe(profile: PublicProfile, action: SwipeAction) {
    const [outcome] = await Promise.all([postSwipe(profile.id, action), topCard.current?.fling(action)]);
    if (outcome.kind === "failed") await topCard.current?.restore();
    dispatch({ type: "swipe_settled", profileId: profile.id, outcome });
    setAnnouncement(announcementFor(profile, action, outcome));
    // 409: an earlier attempt was saved and its response lost; it may have
    // been a match, so refresh the list (without showing the match screen).
    if (outcome.kind === "matched" || outcome.kind === "already_swiped") onMatchesChanged();
    inFlight.current = false;
  }

  const inputEnabled = canSwipe(state);
  const [top, next] = state.profiles;

  return (
    <div className="flex h-full flex-col">
      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>

      <div className="relative min-h-0 flex-1 px-4 pt-2">
        {state.status === "loading" && <CardSkeleton />}

        {state.status === "error" && (
          <StatePanel title="Couldn't load profiles" body="Check your connection and try again.">
            <button type="button" onClick={retryLoad} className={primaryButton}>
              Try again
            </button>
          </StatePanel>
        )}

        {state.status === "ready" && !top && (
          <StatePanel title="You're all caught up" body="You've seen everyone for now. Check back later.">
            <button type="button" onClick={onShowMatches} className={primaryButton}>
              See matches
            </button>
          </StatePanel>
        )}

        {state.status === "ready" && top && (
          <div className="relative h-full">
            {next && (
              <SwipeCard
                key={next.id}
                profile={next}
                isTop={false}
                draggable={false}
                revealed={state.pending !== null}
                onSwipe={() => false}
              />
            )}
            <SwipeCard
              key={top.id}
              ref={topCard}
              profile={top}
              isTop
              draggable={inputEnabled}
              revealed
              onSwipe={startSwipe}
            />
          </div>
        )}
      </div>

      <div className="px-4 pb-4 pt-3">
        {state.swipeFailed && (
          <p role="alert" className="mb-3 rounded-xl bg-amber-50 px-4 py-2 text-center text-sm text-amber-900 ring-1 ring-amber-200">
            Couldn&apos;t save that swipe. Check your connection and try again.
          </p>
        )}
        {state.status === "ready" && top && (
          <div className="flex items-center justify-center gap-8">
            <button
              type="button"
              aria-label={`Pass on ${top.name}`}
              disabled={!inputEnabled}
              onClick={() => startSwipe("pass")}
              className={`${roundButton} text-rose-500`}
            >
              <XIcon className="size-8" strokeWidth={2.5} />
            </button>
            <button
              type="button"
              aria-label={`Like ${top.name}`}
              disabled={!inputEnabled}
              onClick={() => startSwipe("like")}
              className={`${roundButton} text-emerald-500`}
            >
              <HeartIcon className="size-8 fill-current" />
            </button>
          </div>
        )}
      </div>

      {state.match && (
        <MatchDialog
          profile={state.match}
          onClose={() => dispatch({ type: "match_dismissed" })}
          onShowMatches={() => {
            dispatch({ type: "match_dismissed" });
            onShowMatches();
          }}
        />
      )}
    </div>
  );
}

const primaryButton =
  "rounded-full bg-rose-500 px-6 py-3 font-semibold text-white shadow-sm transition hover:bg-rose-600 active:scale-[0.98]";

// Disabled styling is delayed so the brief block during a normal save doesn't flicker.
const roundButton =
  "flex size-16 items-center justify-center rounded-full bg-white shadow-lg ring-1 ring-black/5 transition hover:scale-105 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 disabled:delay-150 disabled:hover:scale-100";

function StatePanel({ title, body, children }: { title: string; body: string; children: React.ReactNode }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
      <h2 className="text-xl font-semibold">{title}</h2>
      <p className="text-neutral-600">{body}</p>
      <div className="mt-2">{children}</div>
    </div>
  );
}

function CardSkeleton() {
  return (
    <div role="status" aria-label="Loading profiles" className="flex h-full animate-pulse flex-col overflow-hidden rounded-3xl bg-white shadow-xl ring-1 ring-black/5">
      <div className="flex min-h-28 flex-1 items-center justify-center bg-neutral-100">
        <div className="aspect-square h-[75%] max-h-40 rounded-full bg-neutral-200" />
      </div>
      <div className="shrink-0 space-y-3 p-5">
        <div className="h-6 w-1/2 rounded bg-neutral-200" />
        <div className="h-4 w-1/3 rounded bg-neutral-200" />
        <div className="h-4 w-full rounded bg-neutral-200" />
        <div className="h-4 w-4/5 rounded bg-neutral-200" />
      </div>
    </div>
  );
}
