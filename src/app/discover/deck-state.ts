import type { SwipeOutcome } from "@/lib/api-client";
import type { PublicProfile, SwipeAction } from "@/shared/api-types";

export type DeckState = {
  status: "loading" | "ready" | "error";
  /** Unswiped profiles in server order; the first is the top card. */
  profiles: PublicProfile[];
  /** The swipe being saved. While set, all swipe input is blocked. */
  pending: { profileId: number; action: SwipeAction } | null;
  /** The last swipe failed and its card was brought back. */
  swipeFailed: boolean;
  /** Set only from a response that said matched. */
  match: PublicProfile | null;
};

export type DeckEvent =
  | { type: "load_start" }
  | { type: "load_ok"; profiles: PublicProfile[] }
  | { type: "load_failed" }
  | { type: "swipe_start"; profileId: number; action: SwipeAction }
  | { type: "swipe_settled"; profileId: number; outcome: SwipeOutcome }
  | { type: "match_dismissed" };

export const initialDeckState: DeckState = {
  status: "loading",
  profiles: [],
  pending: null,
  swipeFailed: false,
  match: null,
};

export function canSwipe(state: DeckState): boolean {
  return state.status === "ready" && state.pending === null && state.match === null && state.profiles.length > 0;
}

export function deckReducer(state: DeckState, event: DeckEvent): DeckState {
  switch (event.type) {
    case "load_start":
      return { ...initialDeckState };

    case "load_ok":
      return { ...initialDeckState, status: "ready", profiles: event.profiles };

    case "load_failed":
      return { ...initialDeckState, status: "error" };

    case "swipe_start":
      // Double input guard: one swipe at a time, only on the top card.
      if (!canSwipe(state) || state.profiles[0].id !== event.profileId) return state;
      return {
        ...state,
        pending: { profileId: event.profileId, action: event.action },
        swipeFailed: false,
      };

    case "swipe_settled": {
      if (state.pending?.profileId !== event.profileId) return state;
      const { outcome } = event;
      if (outcome.kind === "failed") {
        // Keep the card on top so the user can retry.
        return { ...state, pending: null, swipeFailed: true };
      }
      // saved, matched, already_swiped (409) and gone (404) all move on.
      return {
        ...state,
        pending: null,
        profiles: state.profiles.filter((p) => p.id !== event.profileId),
        match: outcome.kind === "matched" ? outcome.profile : null,
      };
    }

    case "match_dismissed":
      return { ...state, match: null };
  }
}
