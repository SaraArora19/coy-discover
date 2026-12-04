import { z } from "zod";

/** Responses are per-user and change on every swipe; never cache them. */
const noStore = { "Cache-Control": "no-store" };

export const swipeBodySchema = z.strictObject({
  profileId: z.int().positive(),
  action: z.enum(["like", "pass"]),
});

/**
 * Every error body is a fixed string chosen by the error kind alone, never
 * built from request data or database rows, so it can't reveal anything
 * about another user's swipe.
 */
const ERRORS = {
  invalid_body: { status: 400, message: "Invalid request body." },
  self: { status: 400, message: "You can't swipe on yourself." },
  not_found: { status: 404, message: "Profile not found." },
  already_swiped: { status: 409, message: "You have already swiped on this profile." },
} as const;

export type ApiErrorKind = keyof typeof ERRORS;

export function apiError(kind: ApiErrorKind): Response {
  const { status, message } = ERRORS[kind];
  return Response.json({ error: message }, { status, headers: noStore });
}

export function apiJson(body: unknown): Response {
  return Response.json(body, { headers: noStore });
}
