/**
 * HTTP-level tests: call the real route handlers against an in-memory
 * database and compare full responses (status, headers, body bytes).
 */
import { and, eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from "vitest";
import type { Db } from "@/db/client";
import { matches, swipes } from "@/db/schema";
import {
  CURRENT_USER_ID as ME,
  seedInboundLikeIds,
  seedInboundPassIds,
  seedProfiles,
} from "@/db/seed-data";
import { createTestDb } from "@/test/db";

let db: Db;
vi.mock("@/db", () => ({ getDb: () => db }));
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  connection: async () => {},
}));

const { GET: feedGET } = await import("./feed/route");
const { POST: swipePOST } = await import("./swipe/route");
const { GET: matchesGET } = await import("./matches/route");

// Seeded inbound states (see src/db/seed-data.ts).
const LIKED_ME = 3;
const PASSED_ME = 5;
const NO_SWIPE = 2;
const NO_SWIPE_IDS = seedProfiles
  .map((p) => p.id!)
  .filter((id) => !seedInboundLikeIds.includes(id) && !seedInboundPassIds.includes(id));

const PUBLIC_KEYS = ["age", "bio", "id", "interests", "location", "name", "photoUrl"];

type Snapshot = { status: number; contentType: string | null; cacheControl: string | null; body: string };

async function snapshot(res: Response): Promise<Snapshot> {
  return {
    status: res.status,
    contentType: res.headers.get("content-type"),
    cacheControl: res.headers.get("cache-control"),
    body: await res.text(),
  };
}

function swipe(body: unknown, raw = false) {
  return swipePOST(
    new Request("http://test/api/swipe", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: raw ? (body as string) : JSON.stringify(body),
    }),
  );
}
const like = (profileId: number) => swipe({ profileId, action: "like" });
const pass = (profileId: number) => swipe({ profileId, action: "pass" });

async function feedIds(): Promise<number[]> {
  const { profiles } = await (await feedGET()).json();
  return profiles.map((p: { id: number }) => p.id);
}

async function swipeRow(targetId: number) {
  return db
    .select()
    .from(swipes)
    .where(and(eq(swipes.swiperId, ME), eq(swipes.targetId, targetId)));
}

let consoleSpies: MockInstance[];
beforeEach(async () => {
  db = await createTestDb();
  consoleSpies = (["log", "info", "warn", "error", "debug"] as const).map((m) =>
    vi.spyOn(console, m).mockImplementation(() => {}),
  );
});
afterEach(() => {
  // Privacy rule 7: the API never logs anything, so it never logs swipes.
  for (const spy of consoleSpies) expect(spy).not.toHaveBeenCalled();
  vi.restoreAllMocks();
  db.$client.close();
});

describe("GET /api/feed", () => {
  it("returns public fields only, with no cache", async () => {
    const res = await feedGET();
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const { profiles } = await res.json();
    expect(profiles.length).toBeGreaterThanOrEqual(30);
    for (const p of profiles) expect(Object.keys(p).sort()).toEqual(PUBLIC_KEYS);
  });

  it("never includes the logged-in user", async () => {
    expect(await feedIds()).not.toContain(ME);
    for (const p of seedProfiles.slice(0, 10)) await pass(p.id!);
    expect(await feedIds()).not.toContain(ME);
    for (const p of seedProfiles.slice(10)) await like(p.id!);
    expect(await feedIds()).toEqual([]);
  });

  it("keeps the same contents and order when inbound likes change", async () => {
    const before = await snapshot(await feedGET());

    // Remove every inbound swipe.
    await db.delete(swipes).where(eq(swipes.targetId, ME));
    expect(await snapshot(await feedGET())).toEqual(before);

    // Everyone likes the user.
    await db
      .insert(swipes)
      .values(seedProfiles.map((p) => ({ swiperId: p.id!, targetId: ME, action: "like" as const })));
    expect(await snapshot(await feedGET())).toEqual(before);

    // Everyone passes on the user.
    await db.update(swipes).set({ action: "pass" }).where(eq(swipes.targetId, ME));
    expect(await snapshot(await feedGET())).toEqual(before);
  });

  it("keeps the same contents and order when inbound likes change mid-deck", async () => {
    await pass(2);
    await like(4);
    const before = await snapshot(await feedGET());
    await db
      .insert(swipes)
      .values([7, 8, 9].map((id) => ({ swiperId: id, targetId: ME, action: "like" as const })));
    await db.delete(swipes).where(and(eq(swipes.targetId, ME), eq(swipes.swiperId, LIKED_ME)));
    expect(await snapshot(await feedGET())).toEqual(before);
  });
});

describe("POST /api/swipe: responses reveal nothing beyond a mutual match", () => {
  it('gives identical like responses for "they passed" and "no swipe yet"', async () => {
    const reference = await snapshot(await like(NO_SWIPE));
    expect(reference).toEqual({
      status: 200,
      contentType: "application/json",
      cacheControl: "no-store",
      body: JSON.stringify({ matched: false }),
    });
    expect(await snapshot(await like(PASSED_ME))).toEqual(reference);

    for (const id of [...seedInboundPassIds, ...NO_SWIPE_IDS]) {
      if (id === NO_SWIPE || id === PASSED_ME) continue;
      expect(await snapshot(await like(id))).toEqual(reference);
    }
  });

  it("gives identical pass responses for liked, passed and no inbound swipe", async () => {
    const reference = await snapshot(await pass(NO_SWIPE));
    expect(reference.body).toBe(JSON.stringify({ matched: false }));
    expect(await snapshot(await pass(LIKED_ME))).toEqual(reference);
    expect(await snapshot(await pass(PASSED_ME))).toEqual(reference);

    // And for every other seeded profile, whatever its inbound state.
    for (const p of seedProfiles) {
      if ([NO_SWIPE, LIKED_ME, PASSED_ME].includes(p.id!)) continue;
      expect(await snapshot(await pass(p.id!))).toEqual(reference);
    }
    expect(await db.$count(matches)).toBe(0);
  });

  it("returns the matched profile (public fields only) when a like is mutual", async () => {
    const res = await like(LIKED_ME);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(Object.keys(body).sort()).toEqual(["matched", "profile"]);
    expect(body.matched).toBe(true);
    expect(body.profile.id).toBe(LIKED_ME);
    expect(Object.keys(body.profile).sort()).toEqual(PUBLIC_KEYS);
  });
});

describe("POST /api/swipe: rejections", () => {
  it("rejects a repeat swipe and keeps the first one", async () => {
    // pass, then try to like: still a pass, no match.
    await pass(LIKED_ME);
    const [first] = await swipeRow(LIKED_ME);
    const repeat = await snapshot(await like(LIKED_ME));
    expect(repeat.status).toBe(409);
    expect(await swipeRow(LIKED_ME)).toEqual([first]);
    expect(await db.$count(matches)).toBe(0);

    // like (match), then try to pass: still a like, match kept.
    await like(seedInboundLikeIds[1]);
    const [firstLike] = await swipeRow(seedInboundLikeIds[1]);
    expect((await pass(seedInboundLikeIds[1])).status).toBe(409);
    expect(await swipeRow(seedInboundLikeIds[1])).toEqual([firstLike]);
    expect(await db.$count(matches)).toBe(1);

    // same action twice.
    await like(NO_SWIPE);
    expect((await like(NO_SWIPE)).status).toBe(409);
    expect(await swipeRow(NO_SWIPE)).toHaveLength(1);
  });

  it("gives identical repeat-swipe errors whatever the other person did", async () => {
    for (const id of [LIKED_ME, PASSED_ME, NO_SWIPE]) await pass(id);
    const reference = await snapshot(await like(NO_SWIPE));
    expect(reference.status).toBe(409);
    expect(await snapshot(await like(LIKED_ME))).toEqual(reference);
    expect(await snapshot(await like(PASSED_ME))).toEqual(reference);
    expect(await snapshot(await pass(LIKED_ME))).toEqual(reference);
  });

  it("rejects a self-swipe", async () => {
    for (const action of ["like", "pass"]) {
      const res = await snapshot(await swipe({ profileId: ME, action }));
      expect(res.status).toBe(400);
      expect(JSON.parse(res.body)).toEqual({ error: "You can't swipe on yourself." });
    }
    expect(await db.$count(swipes, eq(swipes.swiperId, ME))).toBe(0);
  });

  it("rejects an unknown profile id", async () => {
    const res = await snapshot(await like(9999));
    expect(res.status).toBe(404);
    expect(JSON.parse(res.body)).toEqual({ error: "Profile not found." });
    expect(await db.$count(swipes, eq(swipes.swiperId, ME))).toBe(0);
  });

  it.each([
    ["invalid JSON", "{not json", true],
    ["empty body", "", true],
    ["JSON null", "null", true],
    ["an array", [], false],
    ["missing action", { profileId: NO_SWIPE }, false],
    ["missing profileId", { action: "like" }, false],
    ["unknown action", { profileId: NO_SWIPE, action: "superlike" }, false],
    ["string profileId", { profileId: String(NO_SWIPE), action: "like" }, false],
    ["fractional profileId", { profileId: 2.5, action: "like" }, false],
    ["zero profileId", { profileId: 0, action: "like" }, false],
    ["negative profileId", { profileId: -2, action: "like" }, false],
    ["extra fields", { profileId: NO_SWIPE, action: "like", swiperId: LIKED_ME }, false],
  ])("rejects a malformed body: %s", async (_label, body, raw) => {
    const res = await snapshot(await swipe(body, raw));
    expect(res.status).toBe(400);
    expect(JSON.parse(res.body)).toEqual({ error: "Invalid request body." });
    expect(await db.$count(swipes, eq(swipes.swiperId, ME))).toBe(0);
  });
});

describe("POST /api/swipe: double submit", () => {
  it("creates one swipe and one match when a mutual like is sent twice at once", async () => {
    const results = await Promise.all([like(LIKED_ME), like(LIKED_ME)]);
    const statuses = results.map((r) => r.status).sort();
    expect(statuses).toEqual([200, 409]);
    const ok = results.find((r) => r.status === 200)!;
    expect((await ok.json()).matched).toBe(true);
    expect(await swipeRow(LIKED_ME)).toHaveLength(1);
    expect(await db.$count(matches)).toBe(1);
  });

  it("creates one swipe and no match when a one-way like is sent twice at once", async () => {
    const results = await Promise.all([like(NO_SWIPE), like(NO_SWIPE)]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await swipeRow(NO_SWIPE)).toHaveLength(1);
    expect(await db.$count(matches)).toBe(0);
  });

  it("keeps whichever of a racing like and pass landed first", async () => {
    const [likeRes, passRes] = await Promise.all([like(LIKED_ME), pass(LIKED_ME)]);
    expect([likeRes.status, passRes.status].sort()).toEqual([200, 409]);
    const [row] = await swipeRow(LIKED_ME);
    expect(row.action).toBe(likeRes.status === 200 ? "like" : "pass");
    expect(await db.$count(matches)).toBe(row.action === "like" ? 1 : 0);
  });

  it("never creates more than one match across many concurrent submits", async () => {
    await Promise.all(Array.from({ length: 10 }, () => like(LIKED_ME)));
    expect(await swipeRow(LIKED_ME)).toHaveLength(1);
    expect(await db.$count(matches)).toBe(1);
  });
});

describe("GET /api/matches", () => {
  it("is empty at the start even though some profiles already liked the user", async () => {
    const res = await snapshot(await matchesGET());
    expect(res.status).toBe(200);
    expect(res.cacheControl).toBe("no-store");
    expect(JSON.parse(res.body)).toEqual({ matches: [] });
  });

  it("lists mutual likes only, with public fields only", async () => {
    await like(NO_SWIPE); // one-way outbound
    await pass(seedInboundLikeIds[2]); // they liked, user passed
    await like(LIKED_ME); // mutual
    const { matches: list } = await (await matchesGET()).json();
    expect(list.map((m: { profile: { id: number } }) => m.profile.id)).toEqual([LIKED_ME]);
    expect(Object.keys(list[0]).sort()).toEqual(["matchedAt", "profile"]);
    expect(Object.keys(list[0].profile).sort()).toEqual(PUBLIC_KEYS);
  });

  it("never includes the logged-in user", async () => {
    for (const id of seedInboundLikeIds) await like(id);
    const { matches: list } = await (await matchesGET()).json();
    expect(list).toHaveLength(seedInboundLikeIds.length);
    expect(list.map((m: { profile: { id: number } }) => m.profile.id)).not.toContain(ME);
  });
});
