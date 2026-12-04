import { connection } from "next/server";
import { getDb } from "@/db";
import { CURRENT_USER_ID } from "@/db/seed-data";
import { getFeed } from "@/server/discover";
import { apiJson } from "@/server/http";

/** GET /api/feed (also /feed): profiles the user has not swiped on yet. */
export async function GET() {
  await connection(); // per-request data: never prerender
  const profiles = await getFeed(getDb(), CURRENT_USER_ID);
  return apiJson({ profiles });
}
