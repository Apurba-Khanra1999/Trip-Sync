import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { tripPollOptions, tripPolls } from "@/db/schema";
import { requireSession, requireTripAccess } from "@/lib/session";
import { handleApiError, NotFoundError } from "@/lib/api-error";
import { logTripActivity } from "@/services/activity.service";
import { notifyTripMembers } from "@/services/notifications.service";

const updatePollSchema = z.object({
  title: z.string().min(2).max(160).optional(),
  description: z.string().max(500).nullable().optional(),
  status: z.enum(["open", "closed"]).optional(),
  allowMultiple: z.boolean().optional(),
  addOption: z
    .object({
      label: z.string().min(1).max(140),
      details: z.string().max(240).optional(),
    })
    .optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ tripId: string; pollId: string }> }
) {
  try {
    const session = await requireSession();
    const { tripId, pollId } = await context.params;
    // ONLY the trip owner can manage polls
    const { trip } = await requireTripAccess(tripId, session.user.id, "owner");

    const existing = await db.query.tripPolls.findFirst({
      where: and(eq(tripPolls.id, pollId), eq(tripPolls.tripId, tripId)),
    });
    if (!existing) throw new NotFoundError("Poll not found");

    const body = await req.json();
    const data = updatePollSchema.parse(body);

    const [updated] = await db
      .update(tripPolls)
      .set({
        ...(data.title !== undefined ? { title: data.title.trim() } : {}),
        ...(data.description !== undefined
          ? { description: data.description }
          : {}),
        ...(data.status !== undefined ? { status: data.status } : {}),
        ...(data.allowMultiple !== undefined
          ? { allowMultiple: data.allowMultiple }
          : {}),
      })
      .where(eq(tripPolls.id, pollId))
      .returning();

    if (data.addOption) {
      const existingOpts = await db
        .select({ id: tripPollOptions.id })
        .from(tripPollOptions)
        .where(eq(tripPollOptions.pollId, pollId));

      await db.insert(tripPollOptions).values({
        pollId,
        label: data.addOption.label.trim(),
        details: data.addOption.details?.trim() || null,
        sortOrder: existingOpts.length,
      });
    }

    await logTripActivity({
      tripId,
      actorId: session.user.id,
      actionType: "poll_updated",
      entityType: "poll",
      entityId: pollId,
      summary: `updated poll "${updated.title}"`,
    });

    await notifyTripMembers({
      tripId,
      excludeUserId: session.user.id,
      type: "poll_updated",
      title: `Poll updated in ${trip.name}`,
      body:
        data.status === "closed"
          ? `${session.user.name} closed poll "${updated.title}"`
          : `${session.user.name} updated poll "${updated.title}"`,
      linkUrl: `/dashboard/trips/${tripId}/polls`,
    });

    return NextResponse.json({ poll: updated });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ tripId: string; pollId: string }> }
) {
  try {
    const session = await requireSession();
    const { tripId, pollId } = await context.params;
    // ONLY the trip owner can delete polls
    const { trip } = await requireTripAccess(tripId, session.user.id, "owner");

    const [deleted] = await db
      .delete(tripPolls)
      .where(and(eq(tripPolls.id, pollId), eq(tripPolls.tripId, tripId)))
      .returning();

    if (!deleted) throw new NotFoundError("Poll not found");

    await logTripActivity({
      tripId,
      actorId: session.user.id,
      actionType: "poll_deleted",
      entityType: "poll",
      entityId: pollId,
      summary: `deleted poll "${deleted.title}"`,
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
