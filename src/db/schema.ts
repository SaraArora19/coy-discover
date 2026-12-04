import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
} from "drizzle-orm/sqlite-core";

/** Everyone in the app, including the single logged-in user. */
export const profiles = sqliteTable(
  "profiles",
  {
    id: integer("id").primaryKey(),
    name: text("name").notNull(),
    age: integer("age").notNull(),
    photoUrl: text("photo_url").notNull(),
    bio: text("bio").notNull(),
    /** City or college, shown under the name. */
    location: text("location").notNull(),
    interests: text("interests", { mode: "json" }).$type<string[]>().notNull(),
  },
  (t) => [check("profiles_age_adult", sql`${t.age} >= 18`)],
);

/**
 * One row per (swiper, target) pair. The composite primary key means a pair
 * can only ever be swiped once, which is what keeps swiped profiles out of
 * the feed for good.
 */
export const swipes = sqliteTable(
  "swipes",
  {
    swiperId: integer("swiper_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    targetId: integer("target_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    action: text("action", { enum: ["like", "pass"] }).notNull(),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => [
    primaryKey({ columns: [t.swiperId, t.targetId] }),
    index("swipes_target_idx").on(t.targetId),
    check("swipes_not_self", sql`${t.swiperId} <> ${t.targetId}`),
    check("swipes_action", sql`${t.action} in ('like', 'pass')`),
  ],
);

/**
 * One row per mutual pair, stored with userAId < userBId so a pair has a
 * single canonical row.
 */
export const matches = sqliteTable(
  "matches",
  {
    userAId: integer("user_a_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    userBId: integer("user_b_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => [
    primaryKey({ columns: [t.userAId, t.userBId] }),
    index("matches_user_b_idx").on(t.userBId),
    check("matches_ordered_pair", sql`${t.userAId} < ${t.userBId}`),
  ],
);

export type Profile = typeof profiles.$inferSelect;
export type NewProfile = typeof profiles.$inferInsert;
export type Swipe = typeof swipes.$inferSelect;
export type SwipeAction = Swipe["action"];
export type Match = typeof matches.$inferSelect;
