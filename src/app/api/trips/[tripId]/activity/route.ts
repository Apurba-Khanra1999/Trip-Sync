import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { activityLogs, user } from "@/db/schema";
import { requireSession, requireTripAccess } from "@/lib/session";
import { handleApiError } from "@/lib/api-error";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ tripId: string }> }
) {
  try {
    const session = await requireSession();
    const { tripId } = await context.params;
    await requireTripAccess(tripId, session.user.id, "member");

    const logs = await db
      .select({
        id: activityLogs.id,
        actionType: activityLogs.actionType,
        entityType: activityLogs.entityType,
        summary: activityLogs.summary,
        createdAt: activityLogs.createdAt,
        actorName: user.name,
        actorImage: user.image,
      })
      .from(activityLogs)
      .innerJoin(user, eq(activityLogs.actorId, user.id))
      .where(eq(activityLogs.tripId, tripId))
      .orderBy(desc(activityLogs.createdAt))
      .limit(100);

    return NextResponse.json({ activities: logs });
  } catch (error) {
    return handleApiError(error);
  }
}
