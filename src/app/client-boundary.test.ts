import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = join(process.cwd(), "src");

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

describe("client boundary", () => {
  it('no "use client" module imports from src/server or src/db', () => {
    const offenders = sourceFiles(SRC)
      .filter((file) => /^\s*["']use client["']/.test(readFileSync(file, "utf8")))
      .filter((file) => /from\s+["'](@\/(server|db)\b|\.\.?\/.*\b(server|db)\/)/.test(readFileSync(file, "utf8")))
      .map((file) => relative(SRC, file));
    expect(offenders).toEqual([]);
  });

  it("the client API module and shared types don't import server code either", () => {
    for (const file of ["lib/api-client.ts", "shared/api-types.ts"]) {
      expect(readFileSync(join(SRC, file), "utf8")).not.toMatch(/from\s+["']@\/(server|db)\b/);
    }
  });
});
