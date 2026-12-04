import { and, asc, desc, eq, ne, notInArray, or, sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import { matches, profiles, swipes, type SwipeAction } from "@/db/schema";
import type { MatchItem } from "@/shared/api-types";
import { toPublicProfile, type PublicProfile } from "./public-profile";

export type { MatchItem };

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
 * Insert the match row for (userId, profileId) only if both like rows exist.
 * Repeatable: does nothing if either side is missing or a pass, or if the
 * match already exists. RETURNING tells the caller whether *this* statement
 * created the match.
 */
function insertMatchIfMutual(db: Db, userId: number, profileId: number) {
  const a = Math.min(userId, profileId);
  const b = Math.max(userId, profileId);
  return db.all<{ user_a_id: number }>(sql`
    INSERT INTO matches (user_a_id, user_b_id)
    SELECT ${a}, ${b}
    WHERE EXISTS (
        SELECT 1 FROM swipes
        WHERE swiper_id = ${userId} AND target_id = ${profileId} AND action = 'like')
      AND EXISTS (
        SELECT 1 FROM swipes
        WHERE swiper_id = ${profileId} AND target_id = ${userId} AND action = 'like')
    ON CONFLICT DO NOTHING
    RETURNING user_a_id
  `);
}

/**
 * Record a like or pass. Returns `matched: true` only when this like completes
 * a mutual pair. A pass, or a like on someone who has not liked the user,
 * returns the same `{ matched: false }` whatever the other person did.
 *
 * The write is a single batch: one round trip, run atomically by the
 * database, so the write lock is held only while it executes. Correctness
 * comes from constraints alone, not from any in-process locking, so it holds
 * across several server instances:
 * - the (swiper, target) primary key makes a repeat or concurrent duplicate
 *   insert nothing, which is reported as `already_swiped` (409), and the
 *   first swipe is left untouched;
 * - `matched` is true only if this batch inserted the match row, and the
 *   matches primary key allows that at most once per pair.
 */
export async function recordSwipe(
  db: Db,
  userId: number,
  profileId: number,
  action: SwipeAction,
): Promise<SwipeResult> {
  if (profileId === userId) return { ok: false, error: "self" };

  const [target] = await db.select().from(profiles).where(eq(profiles.id, profileId));
  if (!target) return { ok: false, error: "not_found" };

  const insertSwipe = db
    .insert(swipes)
    .values({ swiperId: userId, targetId: profileId, action })
    .onConflictDoNothing()
    .returning({ targetId: swipes.targetId });

  let swipeRows: { targetId: number }[];
  let matchRows: { user_a_id: number }[] = [];
  if (action === "like") {
    [swipeRows, matchRows] = await db.batch([insertSwipe, insertMatchIfMutual(db, userId, profileId)]);
  } else {
    [swipeRows] = await db.batch([insertSwipe]);
  }

  if (swipeRows.length === 0) return { ok: false, error: "already_swiped" };
  if (matchRows.length === 1) return { ok: true, matched: true, profile: toPublicProfile(target) };
  return { ok: true, matched: false };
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
