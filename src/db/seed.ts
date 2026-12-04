import type { Db } from "./client";
import { matches, profiles, swipes } from "./schema";
import {
  CURRENT_USER_ID,
  currentUser,
  seedInboundLikeIds,
  seedInboundPassIds,
  seedProfiles,
} from "./seed-data";

/** Wipe all data and insert the deterministic demo dataset. */
export async function seed(db: Db): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.delete(matches);
    await tx.delete(swipes);
    await tx.delete(profiles);

    await tx.insert(profiles).values([currentUser, ...seedProfiles]);

    const inbound = [
      ...seedInboundLikeIds.map((id) => ({ swiperId: id, targetId: CURRENT_USER_ID, action: "like" as const })),
      ...seedInboundPassIds.map((id) => ({ swiperId: id, targetId: CURRENT_USER_ID, action: "pass" as const })),
    ];
    await tx.insert(swipes).values(inbound);
  });
}
