/**
 * Two separate database clients on one SQLite file, standing in for two
 * server instances: separate connection pools, no shared in-process state.
 * Each race sends the same user's swipe through both at once. A thrown error
 * here is what the route would turn into a 500.
 */
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { and, eq } from "drizzle-orm";
import { migrate } from "drizzle-orm/libsql/migrator";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createDb, type Db } from "@/db/client";
import { matches, swipes, type SwipeAction } from "@/db/schema";
import { seed } from "@/db/seed";
import { CURRENT_USER_ID as ME } from "@/db/seed-data";
import { recordSwipe, type SwipeResult } from "./discover";

const RUNS = 50;
const LIKED_ME = 3;
const NO_SWIPE = 2;

let dir: string;
let instanceA: Db;
let instanceB: Db;

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), "coy-race-"));
  const url = `file:${join(dir, "race.db").replaceAll("\\", "/")}`;
  instanceA = createDb(url);
  await migrate(instanceA, { migrationsFolder: "./drizzle" });
  await seed(instanceA);
  instanceB = createDb(url);
});

afterAll(() => {
  instanceA.$client.close();
  instanceB.$client.close();
  try {
    rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
  } catch {
    // harmless leftover temp dir
  }
});

/** Undo the user's own swipes and matches; inbound seed swipes stay. */
async function resetUserSwipes() {
  await instanceA.delete(matches);
  await instanceA.delete(swipes).where(eq(swipes.swiperId, ME));
}
beforeEach(resetUserSwipes);

type Outcome = { action: SwipeAction; result?: SwipeResult; error?: unknown };

/** Run both swipes at once, one per instance, alternating who starts first. */
async function race(run: number, a: SwipeAction, b: SwipeAction, target: number): Promise<Outcome[]> {
  const calls: [Db, SwipeAction][] = run % 2 === 0
    ? [[instanceA, a], [instanceB, b]]
    : [[instanceB, b], [instanceA, a]];
  const settled = await Promise.allSettled(calls.map(([db, action]) => recordSwipe(db, ME, target, action)));
  return settled.map((s, i) =>
    s.status === "fulfilled"
      ? { action: calls[i][1], result: s.value }
      : { action: calls[i][1], error: s.reason },
  );
}

function describeError(e: unknown): string {
  const err = e as { code?: string; message?: string; cause?: { code?: string; message?: string } };
  return [err.code, err.message, err.cause?.code, err.cause?.message].filter(Boolean).join(" | ");
}

async function storedSwipes(target: number) {
  return instanceA
    .select()
    .from(swipes)
    .where(and(eq(swipes.swiperId, ME), eq(swipes.targetId, target)));
}

/**
 * Run a scenario RUNS times. Collect every thrown error (would-be 500) so a
 * failure shows all of them, not just the first.
 */
async function repeat(
  a: SwipeAction,
  b: SwipeAction,
  target: number,
  check: (outcomes: Outcome[]) => Promise<void>,
) {
  const errors: string[] = [];
  for (let run = 0; run < RUNS; run++) {
    await resetUserSwipes();
    const outcomes = await race(run, a, b, target);
    for (const o of outcomes) if ("error" in o && o.error !== undefined) errors.push(`run ${run}: ${describeError(o.error)}`);
    if (outcomes.every((o) => o.result)) await check(outcomes);
  }
  expect(errors, `thrown errors (would be HTTP 500):\n${errors.join("\n")}`).toEqual([]);
}

describe(`two instances, same user, simultaneous swipes (${RUNS} runs each)`, () => {
  it("mutual like: one match, the other request is a clean already_swiped", async () => {
    await repeat("like", "like", LIKED_ME, async (outcomes) => {
      const results = outcomes.map((o) => o.result!);
      expect(results.filter((r) => r.ok && r.matched)).toHaveLength(1);
      expect(results.filter((r) => !r.ok && r.error === "already_swiped")).toHaveLength(1);
      expect(await storedSwipes(LIKED_ME)).toHaveLength(1);
      expect(await instanceA.$count(matches)).toBe(1);
    });
  });

  it("one-way like: no match, the other request is a clean already_swiped", async () => {
    await repeat("like", "like", NO_SWIPE, async (outcomes) => {
      const results = outcomes.map((o) => o.result!);
      expect(results).toContainEqual({ ok: true, matched: false });
      expect(results).toContainEqual({ ok: false, error: "already_swiped" });
      expect(await storedSwipes(NO_SWIPE)).toHaveLength(1);
      expect(await instanceA.$count(matches)).toBe(0);
    });
  });

  it("like racing pass: the stored swipe and the match agree with whichever won", async () => {
    await repeat("like", "pass", LIKED_ME, async (outcomes) => {
      const winners = outcomes.filter((o) => o.result!.ok);
      const losers = outcomes.filter((o) => !o.result!.ok);
      expect(winners).toHaveLength(1);
      expect(losers.map((o) => o.result)).toEqual([{ ok: false, error: "already_swiped" }]);

      const [winner] = winners;
      const [row] = await storedSwipes(LIKED_ME);
      expect(row.action).toBe(winner.action);
      if (winner.action === "like") {
        expect(winner.result).toMatchObject({ ok: true, matched: true });
        expect(await instanceA.$count(matches)).toBe(1);
      } else {
        expect(winner.result).toEqual({ ok: true, matched: false });
        expect(await instanceA.$count(matches)).toBe(0);
      }
    });
  });
});
