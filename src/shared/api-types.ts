/**
 * Shapes of the public API. Shared by the server and the client, so the client
 * never needs to import from src/server or src/db.
 */

/** The only profile fields that ever leave the server. */
export type PublicProfile = {
  id: number;
  name: string;
  age: number;
  photoUrl: string;
  bio: string;
  location: string;
  interests: string[];
};

export type SwipeAction = "like" | "pass";

export type FeedResponse = { profiles: PublicProfile[] };

export type SwipeResponse = { matched: false } | { matched: true; profile: PublicProfile };

export type MatchItem = { profile: PublicProfile; matchedAt: string };

export type MatchesResponse = { matches: MatchItem[] };
