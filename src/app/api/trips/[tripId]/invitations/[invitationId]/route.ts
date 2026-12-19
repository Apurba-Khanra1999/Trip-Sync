import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { tripInvitations } from "@/db/schema";
import { requireSession, requireTripAccess } from "@/lib/session";
import { handleApiError, NotFoundError } from "@/lib/api-error";
import { logTripActivity } from "@/services/activity.service";

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ tripId: string; invitationId: string }> }
) {
  try {
    const session = await requireSession();
    const { tripId, invitationId } = await context.params;
    await requireTripAccess(tripId, session.user.id, "admin");

    const [updated] = await db
      .update(tripInvitations)
      .set({ revokedAt: new Date() })
      .where(
        and(
          eq(tripInvitations.id, invitationId),
          eq(tripInvitations.tripId, tripId)
        )
      )
      .returning();

    if (!updated) throw new NotFoundError("Invitation not found");

    await logTripActivity({
      tripId,
      actorId: session.user.id,
      actionType: "invitation_revoked",
      entityType: "invitation",
      entityId: invitationId,
      summary: `revoked invitation ${updated.code}`,
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
