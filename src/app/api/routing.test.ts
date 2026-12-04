import { existsSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import nextConfig from "../../../next.config";

const APP_DIR = join(process.cwd(), "src", "app");

function findFiles(dir: string, name: RegExp): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return findFiles(path, name);
    return name.test(entry.name) ? [relative(APP_DIR, path).replaceAll("\\", "/")] : [];
  });
}

describe("routing", () => {
  it("rewrites /feed, /swipe and /matches to the API before any page is checked", async () => {
    const rewrites = await nextConfig.rewrites!();
    expect(Array.isArray(rewrites)).toBe(false);
    if (Array.isArray(rewrites)) return;
    expect(rewrites.beforeFiles).toEqual([
      { source: "/feed", destination: "/api/feed" },
      { source: "/swipe", destination: "/api/swipe" },
      { source: "/matches", destination: "/api/matches" },
    ]);
  });

  it("has no UI page at /feed, /swipe or /matches", () => {
    for (const path of ["feed", "swipe", "matches"]) {
      expect(existsSync(join(APP_DIR, path))).toBe(false);
    }
    const pages = findFiles(APP_DIR, /^page\.(tsx?|jsx?|mdx?)$/);
    for (const page of pages) {
      // Strip route groups like (tabs) to get the URL path.
      const url = "/" + page.split("/").slice(0, -1).filter((s) => !/^\(.*\)$/.test(s)).join("/");
      expect(["/feed", "/swipe", "/matches"]).not.toContain(url);
    }
  });

  it("exposes exactly the three brief endpoints and nothing else (no likes-you or debug routes)", () => {
    expect(findFiles(APP_DIR, /^route\.(ts|js)$/).sort()).toEqual([
      "api/feed/route.ts",
      "api/matches/route.ts",
      "api/swipe/route.ts",
    ]);
  });
});
