import { NextRequest, NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  tripInvitations,
  tripJoinRequests,
  tripMembers,
  user,
} from "@/db/schema";
import { requireSession, requireTripAccess } from "@/lib/session";
import { handleApiError, NotFoundError } from "@/lib/api-error";
import { createNotification } from "@/services/notifications.service";
import { logTripActivity } from "@/services/activity.service";

const reviewSchema = z.object({
  requestId: z.string().uuid(),
  decision: z.enum(["approved", "rejected"]),
});

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ tripId: string }> }
) {
  try {
    const session = await requireSession();
    const { tripId } = await context.params;
    await requireTripAccess(tripId, session.user.id, "admin");

    const requests = await db
      .select({
        id: tripJoinRequests.id,
        userId: tripJoinRequests.userId,
        status: tripJoinRequests.status,
        createdAt: tripJoinRequests.createdAt,
        name: user.name,
        email: user.email,
        image: user.image,
      })
      .from(tripJoinRequests)
      .innerJoin(user, eq(tripJoinRequests.userId, user.id))
      .where(
        and(
          eq(tripJoinRequests.tripId, tripId),
          eq(tripJoinRequests.status, "pending")
        )
      );

    return NextResponse.json({ requests });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ tripId: string }> }
) {
  try {
    const session = await requireSession();
    const { tripId } = await context.params;
    const { trip } = await requireTripAccess(tripId, session.user.id, "admin");

    const body = await req.json();
    const { requestId, decision } = reviewSchema.parse(body);

    const requestRow = await db.query.tripJoinRequests.findFirst({
      where: and(
        eq(tripJoinRequests.id, requestId),
        eq(tripJoinRequests.tripId, tripId)
      ),
    });
    if (!requestRow) throw new NotFoundError("Join request not found");

    await db.transaction(async (tx) => {
      await tx
        .update(tripJoinRequests)
        .set({
          status: decision,
          reviewedById: session.user.id,
          reviewedAt: new Date(),
        })
        .where(eq(tripJoinRequests.id, requestId));

      if (decision === "approved") {
        await tx
          .insert(tripMembers)
          .values({
            tripId,
            userId: requestRow.userId,
            role: "member",
          })
          .onConflictDoNothing();

        if (requestRow.invitationId) {
          await tx
            .update(tripInvitations)
            .set({ usesCount: sql`${tripInvitations.usesCount} + 1` })
            .where(eq(tripInvitations.id, requestRow.invitationId));
        }
      }
    });

    if (decision === "approved") {
      await createNotification({
        userId: requestRow.userId,
        tripId,
        type: "join_request_approved",
        title: "Join request approved",
        body: `You were approved to join ${trip.name}!`,
        linkUrl: `/dashboard/trips/${tripId}`,
      });
      await logTripActivity({
        tripId,
        actorId: session.user.id,
        actionType: "member_joined",
        entityType: "member",
        entityId: requestRow.userId,
        summary: `approved a join request`,
      });
    }

    return NextResponse.json({ ok: true, status: decision });
  } catch (error) {
    return handleApiError(error);
  }
}
