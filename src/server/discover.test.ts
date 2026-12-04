import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { migrate } from "drizzle-orm/libsql/migrator";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createDb, type Db } from "@/db/client";
import { seed } from "@/db/seed";
import { CURRENT_USER_ID as ME, seedInboundLikeIds, seedProfiles } from "@/db/seed-data";
import { createTestDb } from "@/test/db";
import { getFeed, getMatches, recordSwipe } from "./discover";

const LIKED_ME = 3;
const NO_SWIPE = 2;

let db: Db;
beforeEach(async () => {
  db = await createTestDb();
});
afterEach(() => db.$client.close());

describe("getFeed", () => {
  it("returns every other profile, ordered by id, before any swipes", async () => {
    const feed = await getFeed(db, ME);
    expect(feed.map((p) => p.id)).toEqual(seedProfiles.map((p) => p.id));
  });

  it("drops a profile once it has been liked or passed", async () => {
    await recordSwipe(db, ME, 2, "like");
    await recordSwipe(db, ME, 4, "pass");
    const ids = (await getFeed(db, ME)).map((p) => p.id);
    expect(ids).not.toContain(2);
    expect(ids).not.toContain(4);
    expect(ids).toHaveLength(seedProfiles.length - 2);
  });

  it("is empty once every profile has been swiped", async () => {
    for (const p of seedProfiles) await recordSwipe(db, ME, p.id!, "pass");
    expect(await getFeed(db, ME)).toEqual([]);
  });
});

describe("recordSwipe", () => {
  it("matches when liking someone who already liked the user", async () => {
    const result = await recordSwipe(db, ME, LIKED_ME, "like");
    expect(result).toMatchObject({ ok: true, matched: true, profile: { id: LIKED_ME } });
  });

  it("does not match when liking someone who has not liked the user", async () => {
    expect(await recordSwipe(db, ME, NO_SWIPE, "like")).toEqual({ ok: true, matched: false });
  });

  it("does not match on a pass, even if they liked the user", async () => {
    expect(await recordSwipe(db, ME, LIKED_ME, "pass")).toEqual({ ok: true, matched: false });
    expect(await getMatches(db, ME)).toEqual([]);
  });

  it("rejects self, unknown and repeat swipes", async () => {
    expect(await recordSwipe(db, ME, ME, "like")).toEqual({ ok: false, error: "self" });
    expect(await recordSwipe(db, ME, 9999, "like")).toEqual({ ok: false, error: "not_found" });
    await recordSwipe(db, ME, NO_SWIPE, "pass");
    expect(await recordSwipe(db, ME, NO_SWIPE, "like")).toEqual({ ok: false, error: "already_swiped" });
  });
});

describe("getMatches", () => {
  it("lists only mutual likes, never one-way likes in either direction", async () => {
    await recordSwipe(db, ME, NO_SWIPE, "like"); // outbound only
    // LIKED_ME and the other seeded likers are inbound only so far.
    expect(await getMatches(db, ME)).toEqual([]);

    await recordSwipe(db, ME, LIKED_ME, "like");
    const list = await getMatches(db, ME);
    expect(list.map((m) => m.profile.id)).toEqual([LIKED_ME]);
    expect(Number.isNaN(Date.parse(list[0].matchedAt))).toBe(false);
  });

  it("lists every mutual match after liking all seeded likers", async () => {
    for (const id of seedInboundLikeIds) await recordSwipe(db, ME, id, "like");
    const ids = (await getMatches(db, ME)).map((m) => m.profile.id).sort((a, b) => a - b);
    expect(ids).toEqual(seedInboundLikeIds);
    expect(ids).not.toContain(ME);
  });
});

describe("double submit on a database file (multiple connections, as in the app)", () => {
  it("records one swipe and one match, and rejects the rest cleanly", async () => {
    const dir = mkdtempSync(join(tmpdir(), "coy-"));
    const fileDb = createDb(`file:${join(dir, "race.db").replaceAll("\\", "/")}`);
    try {
      await migrate(fileDb, { migrationsFolder: "./drizzle" });
      await seed(fileDb);
      const results = await Promise.all(
        Array.from({ length: 8 }, () => recordSwipe(fileDb, ME, LIKED_ME, "like")),
      );
      expect(results.filter((r) => r.ok && r.matched)).toHaveLength(1);
      expect(results.filter((r) => !r.ok && r.error === "already_swiped")).toHaveLength(7);
      expect((await getMatches(fileDb, ME)).map((m) => m.profile.id)).toEqual([LIKED_ME]);
    } finally {
      fileDb.$client.close();
      try {
        rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
      } catch {
        // harmless leftover temp dir
      }
    }
  });
});

describe("persistence", () => {
  it("keeps swipes and matches across a fresh connection to the same database file", async () => {
    const dir = mkdtempSync(join(tmpdir(), "coy-"));
    const url = `file:${join(dir, "test.db").replaceAll("\\", "/")}`;
    try {
      const first = createDb(url);
      await migrate(first, { migrationsFolder: "./drizzle" });
      await seed(first);
      await recordSwipe(first, ME, LIKED_ME, "like");
      await recordSwipe(first, ME, NO_SWIPE, "pass");
      first.$client.close();

      const second = createDb(url);
      const feedIds = (await getFeed(second, ME)).map((p) => p.id);
      expect(feedIds).not.toContain(LIKED_ME);
      expect(feedIds).not.toContain(NO_SWIPE);
      expect((await getMatches(second, ME)).map((m) => m.profile.id)).toEqual([LIKED_ME]);
      second.$client.close();
    } finally {
      try {
        // Windows can hold the file lock briefly after close.
        rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
      } catch {
        // A leftover temp dir is harmless; don't fail the test over cleanup.
      }
    }
  });
});
