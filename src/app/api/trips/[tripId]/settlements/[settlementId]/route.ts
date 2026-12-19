import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { settlements } from "@/db/schema";
import { requireSession, requireTripAccess } from "@/lib/session";
import { ForbiddenError, handleApiError, NotFoundError } from "@/lib/api-error";
import { logTripActivity } from "@/services/activity.service";
import { createNotification } from "@/services/notifications.service";

const updateStatusSchema = z.object({
  status: z.enum(["completed", "rejected", "disputed"]),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ tripId: string; settlementId: string }> }
) {
  try {
    const session = await requireSession();
    const { tripId, settlementId } = await context.params;
    const { trip, role } = await requireTripAccess(
      tripId,
      session.user.id,
      "member"
    );

    const body = await req.json();
    const { status } = updateStatusSchema.parse(body);

    const existing = await db.query.settlements.findFirst({
      where: and(
        eq(settlements.id, settlementId),
        eq(settlements.tripId, tripId)
      ),
    });
    if (!existing) throw new NotFoundError("Settlement not found");

    const isReceiver = existing.receiverId === session.user.id;
    const isAdmin = role === "owner" || role === "admin";
    if (!isReceiver && !isAdmin) {
      throw new ForbiddenError(
        "Only the payment receiver or trip admin can update settlement status"
      );
    }

    const [updated] = await db
      .update(settlements)
      .set({
        status,
        confirmedById: status === "completed" ? session.user.id : null,
        confirmedAt: status === "completed" ? new Date() : null,
      })
      .where(eq(settlements.id, settlementId))
      .returning();

    await createNotification({
      userId: existing.payerId,
      tripId,
      type: "settlement_updated",
      title: `Settlement ${status} in ${trip.name}`,
      body: `Your settlement of ${existing.currency} ${(
        existing.amountMinor / 100
      ).toFixed(2)} was marked ${status}.`,
      linkUrl: `/dashboard/trips/${tripId}/balances`,
    });

    await logTripActivity({
      tripId,
      actorId: session.user.id,
      actionType: "settlement_updated",
      entityType: "settlement",
      entityId: settlementId,
      summary: `marked settlement as ${status}`,
    });

    return NextResponse.json({ settlement: updated });
  } catch (error) {
    return handleApiError(error);
  }
}
