import type {
  FeedResponse,
  MatchItem,
  MatchesResponse,
  PublicProfile,
  SwipeAction,
  SwipeResponse,
} from "@/shared/api-types";

/**
 * What the UI does with a swipe response:
 * - saved / matched: the swipe was recorded by this request;
 * - already_swiped (409): an earlier attempt was recorded (e.g. its response
 *   was lost); move on and refresh matches;
 * - gone (404): the profile no longer exists; move on;
 * - failed: network/server error or unreadable response; bring the card back.
 */
export type SwipeOutcome =
  | { kind: "saved" }
  | { kind: "matched"; profile: PublicProfile }
  | { kind: "already_swiped" }
  | { kind: "gone" }
  | { kind: "failed" };

export async function postSwipe(profileId: number, action: SwipeAction): Promise<SwipeOutcome> {
  let res: Response;
  try {
    res = await fetch("/api/swipe", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ profileId, action }),
      cache: "no-store",
    });
  } catch {
    return { kind: "failed" };
  }

  if (res.status === 409) return { kind: "already_swiped" };
  if (res.status === 404) return { kind: "gone" };
  if (!res.ok) return { kind: "failed" };

  try {
    const body = (await res.json()) as SwipeResponse;
    // Only an explicit `matched: true` with a profile counts as a match.
    if (body.matched === true && body.profile) return { kind: "matched", profile: body.profile };
    return { kind: "saved" };
  } catch {
    // Saved on the server but unreadable here: a retry will get a 409 and
    // move on, refreshing matches.
    return { kind: "failed" };
  }
}

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new Error(`GET ${url} failed with ${res.status}`);
  return (await res.json()) as T;
}

export async function fetchFeed(): Promise<PublicProfile[]> {
  return (await getJson<FeedResponse>("/api/feed")).profiles;
}

export async function fetchMatches(): Promise<MatchItem[]> {
  return (await getJson<MatchesResponse>("/api/matches")).matches;
}
