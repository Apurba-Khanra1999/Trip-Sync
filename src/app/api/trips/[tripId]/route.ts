import { NextRequest, NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { tripDestinations, tripMembers, trips, user } from "@/db/schema";
import { requireSession, requireTripAccess } from "@/lib/session";
import { handleApiError } from "@/lib/api-error";
import { computeTripStatus } from "@/lib/utils";
import { logTripActivity } from "@/services/activity.service";
import { notifyTripMembers } from "@/services/notifications.service";

const coverImageSchema = z
  .string()
  .refine(
    (val) =>
      val === "" ||
      val.startsWith("/api/uploads/cover") ||
      /^https?:\/\/.+/.test(val),
    "Cover image must be a valid URL or uploaded image"
  );

const updateTripSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  description: z.string().max(1000).nullable().optional(),
  coverImage: coverImageSchema.nullable().optional(),
  visibility: z.enum(["private", "invite_only"]).optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  primaryDestination: z.string().min(2).max(100).optional(),
  timezone: z.string().optional(),
  currency: z.string().min(3).max(5).optional(),
  estimatedBudgetMinor: z.number().int().min(0).optional(),
  archive: z.boolean().optional(),
  destinations: z.array(z.string().min(1)).optional(),
});

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ tripId: string }> }
) {
  try {
    const session = await requireSession();
    const { tripId } = await context.params;
    const { trip, role } = await requireTripAccess(tripId, session.user.id, "member");

    const [destinations, members] = await Promise.all([
      db
        .select()
        .from(tripDestinations)
        .where(eq(tripDestinations.tripId, tripId))
        .orderBy(asc(tripDestinations.sortOrder)),
      db
        .select({
          id: tripMembers.id,
          userId: tripMembers.userId,
          role: tripMembers.role,
          joinedAt: tripMembers.joinedAt,
          name: user.name,
          email: user.email,
          image: user.image,
        })
        .from(tripMembers)
        .innerJoin(user, eq(tripMembers.userId, user.id))
        .where(eq(tripMembers.tripId, tripId)),
    ]);

    return NextResponse.json({
      trip: {
        ...trip,
        computedStatus: computeTripStatus(
          trip.startDate,
          trip.endDate,
          trip.status,
          trip.archivedAt
        ),
      },
      myRole: role,
      destinations,
      members,
    });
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
    const data = updateTripSchema.parse(body);

    const nextStart = data.startDate ? new Date(data.startDate) : trip.startDate;
    const nextEnd = data.endDate ? new Date(data.endDate) : trip.endDate;
    const nextArchivedAt =
      data.archive === true
        ? new Date()
        : data.archive === false
          ? null
          : trip.archivedAt;

    const nextStatus = computeTripStatus(
      nextStart,
      nextEnd,
      data.archive === false ? "upcoming" : trip.status,
      nextArchivedAt
    );

    const [updated] = await db
      .update(trips)
      .set({
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.description !== undefined
          ? { description: data.description }
          : {}),
        ...(data.coverImage !== undefined
          ? { coverImage: data.coverImage || null }
          : {}),
        ...(data.visibility !== undefined ? { visibility: data.visibility } : {}),
        ...(data.startDate !== undefined ? { startDate: nextStart } : {}),
        ...(data.endDate !== undefined ? { endDate: nextEnd } : {}),
        ...(data.primaryDestination !== undefined
          ? { primaryDestination: data.primaryDestination }
          : {}),
        ...(data.timezone !== undefined ? { timezone: data.timezone } : {}),
        ...(data.currency !== undefined ? { currency: data.currency } : {}),
        ...(data.estimatedBudgetMinor !== undefined
          ? { estimatedBudgetMinor: data.estimatedBudgetMinor }
          : {}),
        archivedAt: nextArchivedAt,
        status: nextStatus,
      })
      .where(eq(trips.id, tripId))
      .returning();

    if (data.destinations) {
      await db
        .delete(tripDestinations)
        .where(eq(tripDestinations.tripId, tripId));
      if (data.destinations.length > 0) {
        await db.insert(tripDestinations).values(
          data.destinations.map((name, idx) => ({
            tripId,
            name,
            sortOrder: idx,
          }))
        );
      }
    }

    await logTripActivity({
      tripId,
      actorId: session.user.id,
      actionType: "trip_updated",
      entityType: "trip",
      entityId: tripId,
      summary: `updated trip settings`,
    });

    await notifyTripMembers({
      tripId,
      excludeUserId: session.user.id,
      type: "trip_updated",
      title: `Trip details updated`,
      body: `${session.user.name} updated "${updated.name}"`,
      linkUrl: `/dashboard/trips/${tripId}`,
    });

    return NextResponse.json({ trip: updated });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ tripId: string }> }
) {
  try {
    const session = await requireSession();
    const { tripId } = await context.params;
    await requireTripAccess(tripId, session.user.id, "owner");

    await db.delete(trips).where(eq(trips.id, tripId));

    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
