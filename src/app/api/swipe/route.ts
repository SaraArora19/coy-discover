import { getDb } from "@/db";
import { CURRENT_USER_ID } from "@/db/seed-data";
import { recordSwipe } from "@/server/discover";
import { apiError, apiJson, swipeBodySchema } from "@/server/http";

/**
 * POST /api/swipe (also /swipe): body { profileId, action: "like" | "pass" }.
 * 200 { matched: false } or { matched: true, profile }.
 */
export async function POST(request: Request) {
  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return apiError("invalid_body");
  }

  const body = swipeBodySchema.safeParse(json);
  if (!body.success) return apiError("invalid_body");

  const result = await recordSwipe(getDb(), CURRENT_USER_ID, body.data.profileId, body.data.action);
  if (!result.ok) return apiError(result.error);

  return result.matched
    ? apiJson({ matched: true, profile: result.profile })
    : apiJson({ matched: false });
}
