import { and, eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestDb } from "@/test/db";
import type { Db } from "./client";
import { matches, profiles, swipes } from "./schema";
import { seed } from "./seed";
import { CURRENT_USER_ID, seedInboundLikeIds, seedInboundPassIds } from "./seed-data";

let db: Db;
beforeEach(async () => {
  db = await createTestDb();
});
afterEach(() => db.$client.close());

describe("seed", () => {
  it("creates at least 30 complete profiles besides the current user", async () => {
    const others = (await db.select().from(profiles)).filter((p) => p.id !== CURRENT_USER_ID);
    expect(others.length).toBeGreaterThanOrEqual(30);
    for (const p of others) {
      expect(p.name).not.toBe("");
      expect(p.age).toBeGreaterThanOrEqual(18);
      expect(p.photoUrl).toMatch(/^https:\/\//);
      expect(p.bio).not.toBe("");
      expect(p.location).not.toBe("");
      expect(p.interests.length).toBeGreaterThan(0);
    }
  });

  it("has some profiles that already liked the current user", async () => {
    const likes = await db
      .select()
      .from(swipes)
      .where(and(eq(swipes.targetId, CURRENT_USER_ID), eq(swipes.action, "like")));
    expect(likes.map((s) => s.swiperId).sort((a, b) => a - b)).toEqual(seedInboundLikeIds);
    expect(likes.length).toBeGreaterThan(0);
  });

  it("starts with no swipes by the current user and no matches", async () => {
    expect(await db.$count(swipes, eq(swipes.swiperId, CURRENT_USER_ID))).toBe(0);
    expect(await db.$count(matches)).toBe(0);
  });

  it("does not overlap inbound likes and passes", () => {
    expect(seedInboundLikeIds.filter((id) => seedInboundPassIds.includes(id))).toEqual([]);
  });

  it("is repeatable", async () => {
    await seed(db);
    expect(await db.$count(profiles)).toBe(33);
    expect(await db.$count(swipes)).toBe(seedInboundLikeIds.length + seedInboundPassIds.length);
  });

  it("rejects a self-swipe and a duplicate swipe at the database level", async () => {
    await expect(
      db.insert(swipes).values({ swiperId: CURRENT_USER_ID, targetId: CURRENT_USER_ID, action: "like" }),
    ).rejects.toThrow();
    await db.insert(swipes).values({ swiperId: CURRENT_USER_ID, targetId: 2, action: "pass" });
    await expect(
      db.insert(swipes).values({ swiperId: CURRENT_USER_ID, targetId: 2, action: "like" }),
    ).rejects.toThrow();
  });
});
