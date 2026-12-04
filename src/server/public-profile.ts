import type { Profile } from "@/db/schema";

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

/**
 * The single serializer for profiles in API responses. Picks public fields
 * explicitly so nothing else on the row (or joined onto it) can leak.
 */
export function toPublicProfile(row: Profile): PublicProfile {
  return {
    id: row.id,
    name: row.name,
    age: row.age,
    photoUrl: row.photoUrl,
    bio: row.bio,
    location: row.location,
    interests: [...row.interests],
  };
}
