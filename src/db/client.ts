import { createClient, type Client } from "@libsql/client";
import { drizzle, type LibSQLDatabase } from "drizzle-orm/libsql";
import * as schema from "./schema";

export type Db = LibSQLDatabase<typeof schema> & { $client: Client };

export const DEFAULT_DATABASE_URL = "file:local.db";

/** Create a Drizzle client. Tests pass ":memory:" for an isolated database. */
export function createDb(url: string = process.env.DATABASE_URL ?? DEFAULT_DATABASE_URL): Db {
  // Busy timeout (ms): wait briefly if another process holds the file lock.
  const client = createClient({ url, timeout: 5000 });
  return drizzle({ client, schema });
}
