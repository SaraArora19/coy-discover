import { and, asc, desc, eq, ne, notInArray, or } from "drizzle-orm";
import type { Db } from "@/db/client";
import { matches, profiles, swipes, type SwipeAction } from "@/db/schema";
import { toPublicProfile, type PublicProfile } from "./public-profile";
import { serialized } from "./serialize";

export type MatchItem = { profile: PublicProfile; matchedAt: string };

export type SwipeResult =
  | { ok: true; matched: false }
  | { ok: true; matched: true; profile: PublicProfile }
  | { ok: false; error: "self" | "not_found" | "already_swiped" };

/**
 * Profiles the user has not swiped on, in a fixed order (by id).
 *
 * Privacy: this query only looks at swipes *made by* the user. Swipes made
 * *towards* the user never affect which profiles appear or their order.
 */
export async function getFeed(db: Db, userId: number): Promise<PublicProfile[]> {
  const swipedByUser = db
    .select({ id: swipes.targetId })
    .from(swipes)
    .where(eq(swipes.swiperId, userId));

  const rows = await db
    .select()
    .from(profiles)
    .where(and(ne(profiles.id, userId), notInArray(profiles.id, swipedByUser)))
    .orderBy(asc(profiles.id));

  return rows.map(toPublicProfile);
}

/**
 * Record a like or pass. Returns `matched: true` only when this like completes
 * a mutual pair. A pass, or a like on someone who has not liked the user,
 * returns the same `{ matched: false }` whatever the other person did.
 *
 * Runs in one write transaction: the (swiper, target) primary key means a
 * repeat or double-submitted swipe inserts nothing and is rejected, and the
 * first swipe is left untouched.
 */
export async function recordSwipe(
  db: Db,
  userId: number,
  profileId: number,
  action: SwipeAction,
): Promise<SwipeResult> {
  if (profileId === userId) return { ok: false, error: "self" };

  return serialized(db, () => db.transaction(async (tx) => {
    const [target] = await tx.select().from(profiles).where(eq(profiles.id, profileId));
    if (!target) return { ok: false, error: "not_found" } as const;

    const inserted = await tx
      .insert(swipes)
      .values({ swiperId: userId, targetId: profileId, action })
      .onConflictDoNothing()
      .returning({ targetId: swipes.targetId });
    if (inserted.length === 0) return { ok: false, error: "already_swiped" } as const;

    if (action === "pass") return { ok: true, matched: false } as const;

    const [theirLike] = await tx
      .select({ swiperId: swipes.swiperId })
      .from(swipes)
      .where(
        and(
          eq(swipes.swiperId, profileId),
          eq(swipes.targetId, userId),
          eq(swipes.action, "like"),
        ),
      );
    if (!theirLike) return { ok: true, matched: false } as const;

    await tx
      .insert(matches)
      .values({ userAId: Math.min(userId, profileId), userBId: Math.max(userId, profileId) })
      .onConflictDoNothing();

    return { ok: true, matched: true, profile: toPublicProfile(target) } as const;
  })); // libSQL opens this as a "write" (BEGIN IMMEDIATE) transaction.
}

/** Mutual matches only, newest first. */
export async function getMatches(db: Db, userId: number): Promise<MatchItem[]> {
  const rows = await db
    .select({ profile: profiles, matchedAt: matches.createdAt })
    .from(matches)
    .innerJoin(
      profiles,
      or(
        and(eq(matches.userAId, userId), eq(profiles.id, matches.userBId)),
        and(eq(matches.userBId, userId), eq(profiles.id, matches.userAId)),
      ),
    )
    .orderBy(desc(matches.createdAt), asc(profiles.id));

  return rows.map((r) => ({
    profile: toPublicProfile(r.profile),
    matchedAt: r.matchedAt.toISOString(),
  }));
}
