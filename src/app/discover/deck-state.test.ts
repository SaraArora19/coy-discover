import { describe, expect, it } from "vitest";
import type { SwipeOutcome } from "@/lib/api-client";
import type { PublicProfile } from "@/shared/api-types";
import { canSwipe, deckReducer, initialDeckState, type DeckState } from "./deck-state";

const profile = (id: number): PublicProfile => ({
  id,
  name: `P${id}`,
  age: 22,
  photoUrl: "https://randomuser.me/api/portraits/women/1.jpg",
  bio: "bio",
  location: "Pune",
  interests: ["x"],
});

const ready = (): DeckState => deckReducer(initialDeckState, { type: "load_ok", profiles: [profile(2), profile(3), profile(4)] });

function swipeTop(state: DeckState, outcome: SwipeOutcome, action: "like" | "pass" = "like") {
  const id = state.profiles[0].id;
  const pending = deckReducer(state, { type: "swipe_start", profileId: id, action });
  return { pending, settled: deckReducer(pending, { type: "swipe_settled", profileId: id, outcome }) };
}

describe("deckReducer", () => {
  it("starts loading, then shows the feed in server order", () => {
    expect(initialDeckState.status).toBe("loading");
    expect(ready().profiles.map((p) => p.id)).toEqual([2, 3, 4]);
    expect(deckReducer(initialDeckState, { type: "load_failed" }).status).toBe("error");
  });

  it("blocks all swipe input while a swipe is saving", () => {
    const { pending } = swipeTop(ready(), { kind: "saved" });
    expect(canSwipe(pending)).toBe(false);
    // A second press on the same card, or a swipe on another card, is ignored.
    expect(deckReducer(pending, { type: "swipe_start", profileId: 2, action: "pass" })).toBe(pending);
    expect(deckReducer(pending, { type: "swipe_start", profileId: 3, action: "like" })).toBe(pending);
  });

  it("only swipes the top card", () => {
    const state = ready();
    expect(deckReducer(state, { type: "swipe_start", profileId: 3, action: "like" })).toBe(state);
  });

  it("moves on after a saved swipe, with no match screen", () => {
    const { settled } = swipeTop(ready(), { kind: "saved" });
    expect(settled.profiles.map((p) => p.id)).toEqual([3, 4]);
    expect(settled.match).toBeNull();
    expect(canSwipe(settled)).toBe(true);
  });

  it("shows the match screen only when the response said matched", () => {
    const { settled } = swipeTop(ready(), { kind: "matched", profile: profile(2) });
    expect(settled.match?.id).toBe(2);
    expect(canSwipe(settled)).toBe(false); // blocked until dismissed
    const dismissed = deckReducer(settled, { type: "match_dismissed" });
    expect(dismissed.match).toBeNull();
    expect(canSwipe(dismissed)).toBe(true);
  });

  it.each<SwipeOutcome>([{ kind: "saved" }, { kind: "already_swiped" }, { kind: "gone" }, { kind: "failed" }])(
    "never shows the match screen for outcome %o",
    (outcome) => {
      expect(swipeTop(ready(), outcome).settled.match).toBeNull();
    },
  );

  it("on 409, treats the profile as already swiped and moves on", () => {
    const { settled } = swipeTop(ready(), { kind: "already_swiped" });
    expect(settled.profiles.map((p) => p.id)).toEqual([3, 4]);
    expect(settled.swipeFailed).toBe(false);
  });

  it("on failure, keeps the card on top and allows a retry", () => {
    const { settled } = swipeTop(ready(), { kind: "failed" });
    expect(settled.profiles.map((p) => p.id)).toEqual([2, 3, 4]);
    expect(settled.swipeFailed).toBe(true);
    expect(canSwipe(settled)).toBe(true);

    const retry = swipeTop(settled, { kind: "saved" });
    expect(retry.pending.swipeFailed).toBe(false);
    expect(retry.settled.profiles.map((p) => p.id)).toEqual([3, 4]);
  });

  it("ignores a settle for a swipe that isn't pending", () => {
    const state = ready();
    expect(deckReducer(state, { type: "swipe_settled", profileId: 2, outcome: { kind: "saved" } })).toBe(state);
  });

  it("reaches the empty state after the last card", () => {
    let state = deckReducer(initialDeckState, { type: "load_ok", profiles: [profile(2)] });
    state = swipeTop(state, { kind: "saved" }, "pass").settled;
    expect(state.status).toBe("ready");
    expect(state.profiles).toEqual([]);
    expect(canSwipe(state)).toBe(false);
  });
});
