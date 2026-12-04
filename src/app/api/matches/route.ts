import { connection } from "next/server";
import { getDb } from "@/db";
import { CURRENT_USER_ID } from "@/db/seed-data";
import { getMatches } from "@/server/discover";
import { apiJson } from "@/server/http";

/** GET /api/matches (also /matches): the user's mutual matches. */
export async function GET() {
  await connection(); // per-request data: never prerender
  const matches = await getMatches(getDb(), CURRENT_USER_ID);
  return apiJson({ matches });
}
