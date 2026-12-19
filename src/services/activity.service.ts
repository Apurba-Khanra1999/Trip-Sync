import { db } from "@/db";
import { activityLogs } from "@/db/schema";

interface LogActivityInput {
  tripId: string;
  actorId: string;
  actionType: string;
  entityType: string;
  entityId?: string | null;
  summary: string;
  metadata?: Record<string, unknown>;
}

export async function logTripActivity(input: LogActivityInput) {
  try {
    await db.insert(activityLogs).values({
      tripId: input.tripId,
      actorId: input.actorId,
      actionType: input.actionType,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      summary: input.summary,
      metadata: input.metadata ?? null,
    });
  } catch (err) {
    console.error("[ActivityService] Failed to log activity:", err);
  }
}
