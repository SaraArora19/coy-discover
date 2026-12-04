import { migrate } from "drizzle-orm/libsql/migrator";
import { createDb, type Db } from "@/db/client";
import { seed } from "@/db/seed";

/** Fresh, migrated, seeded in-memory database for one test. */
export async function createTestDb(): Promise<Db> {
  const db = createDb(":memory:");
  await migrate(db, { migrationsFolder: "./drizzle" });
  await seed(db);
  return db;
}
