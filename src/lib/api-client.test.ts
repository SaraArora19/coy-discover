import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchFeed, fetchMatches, postSwipe } from "./api-client";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

function mockFetch(impl: () => Promise<Response>) {
  const fn = vi.fn(impl);
  vi.stubGlobal("fetch", fn);
  return fn;
}

afterEach(() => vi.unstubAllGlobals());

const PROFILE = { id: 3, name: "Diya", age: 21, photoUrl: "u", bio: "b", location: "l", interests: [] };

describe("postSwipe", () => {
  it("sends the swipe as JSON to /api/swipe", async () => {
    const fn = mockFetch(async () => json({ matched: false }));
    await postSwipe(3, "like");
    const [url, init] = fn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/swipe");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body as string)).toEqual({ profileId: 3, action: "like" });
  });

  it("maps a saved swipe", async () => {
    mockFetch(async () => json({ matched: false }));
    expect(await postSwipe(2, "pass")).toEqual({ kind: "saved" });
  });

  it("maps a match only from an explicit matched: true with a profile", async () => {
    mockFetch(async () => json({ matched: true, profile: PROFILE }));
    expect(await postSwipe(3, "like")).toEqual({ kind: "matched", profile: PROFILE });

    mockFetch(async () => json({ matched: "true", profile: PROFILE }));
    expect(await postSwipe(3, "like")).toEqual({ kind: "saved" });

    mockFetch(async () => json({ matched: true }));
    expect(await postSwipe(3, "like")).toEqual({ kind: "saved" });
  });

  it("maps 409 to already_swiped and 404 to gone", async () => {
    mockFetch(async () => json({ error: "x" }, 409));
    expect(await postSwipe(3, "like")).toEqual({ kind: "already_swiped" });
    mockFetch(async () => json({ error: "x" }, 404));
    expect(await postSwipe(3, "like")).toEqual({ kind: "gone" });
  });

  it.each([400, 500, 502, 503])("maps HTTP %i to failed", async (status) => {
    mockFetch(async () => json({ error: "x" }, status));
    expect(await postSwipe(3, "like")).toEqual({ kind: "failed" });
  });

  it("maps a network error or an unreadable body to failed", async () => {
    mockFetch(async () => {
      throw new TypeError("Failed to fetch");
    });
    expect(await postSwipe(3, "like")).toEqual({ kind: "failed" });

    mockFetch(async () => new Response("not json", { status: 200 }));
    expect(await postSwipe(3, "like")).toEqual({ kind: "failed" });
  });
});

describe("fetchFeed / fetchMatches", () => {
  it("return the lists and throw on HTTP errors", async () => {
    mockFetch(async () => json({ profiles: [PROFILE] }));
    expect(await fetchFeed()).toEqual([PROFILE]);
    mockFetch(async () => json({ matches: [] }));
    expect(await fetchMatches()).toEqual([]);
    mockFetch(async () => json({ error: "x" }, 500));
    await expect(fetchFeed()).rejects.toThrow();
    await expect(fetchMatches()).rejects.toThrow();
  });
});
