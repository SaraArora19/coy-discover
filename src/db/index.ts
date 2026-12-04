import { createDb, type Db } from "./client";

let db: Db | undefined;

/** The app's shared database client, created on first use. */
export function getDb(): Db {
  db ??= createDb();
  return db;
}
