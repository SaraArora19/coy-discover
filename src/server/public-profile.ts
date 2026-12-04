import type { Profile } from "@/db/schema";
import type { PublicProfile } from "@/shared/api-types";

export type { PublicProfile };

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
