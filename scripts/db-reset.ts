/**
 * Recreate the local database: apply migrations, then load the demo seed.
 * Usage: npm run db:reset
 */
import { migrate } from "drizzle-orm/libsql/migrator";
import { createDb } from "../src/db/client";
import { matches, profiles, swipes } from "../src/db/schema";
import { seed } from "../src/db/seed";

async function main() {
  const db = createDb();
  await migrate(db, { migrationsFolder: "./drizzle" });
  await seed(db);

  const [p, s, m] = await Promise.all([
    db.$count(profiles),
    db.$count(swipes),
    db.$count(matches),
  ]);
  console.log(`Seeded ${p} profiles (incl. current user), ${s} swipes, ${m} matches.`);
  db.$client.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
