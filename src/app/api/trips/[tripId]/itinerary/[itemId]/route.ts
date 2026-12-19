import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { itineraryItems } from "@/db/schema";
import { requireSession, requireTripAccess } from "@/lib/session";
import { handleApiError, NotFoundError } from "@/lib/api-error";
import { notifyTripMembers } from "@/services/notifications.service";

const updateItemSchema = z.object({
  dayId: z.string().uuid().optional(),
  title: z.string().min(1).max(120).optional(),
  description: z.string().max(1000).nullable().optional(),
  location: z.string().max(200).nullable().optional(),
  latitude: z.number().nullable().optional(),
  longitude: z.number().nullable().optional(),
  startTime: z.string().max(20).nullable().optional(),
  endTime: z.string().max(20).nullable().optional(),
  estimatedDurationMinutes: z.number().int().min(0).nullable().optional(),
  estimatedCostMinor: z.number().int().min(0).optional(),
  category: z.string().optional(),
  notes: z.string().max(1000).nullable().optional(),
  bookingConfirmation: z.string().max(200).nullable().optional(),
  isCompleted: z.boolean().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ tripId: string; itemId: string }> }
) {
  try {
    const session = await requireSession();
    const { tripId, itemId } = await context.params;
    const { trip } = await requireTripAccess(tripId, session.user.id, "editor");

    const body = await req.json();
    const data = updateItemSchema.parse(body);

    const [updated] = await db
      .update(itineraryItems)
      .set(data)
      .where(
        and(eq(itineraryItems.id, itemId), eq(itineraryItems.tripId, tripId))
      )
      .returning();

    if (!updated) throw new NotFoundError("Activity not found");

    await notifyTripMembers({
      tripId,
      excludeUserId: session.user.id,
      type: "itinerary_updated",
      title: `Itinerary updated in ${trip.name}`,
      body: `${session.user.name} updated "${updated.title}"`,
      linkUrl: `/dashboard/trips/${tripId}/itinerary`,
    });

    return NextResponse.json({ item: updated });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ tripId: string; itemId: string }> }
) {
  try {
    const session = await requireSession();
    const { tripId, itemId } = await context.params;
    const { trip } = await requireTripAccess(tripId, session.user.id, "editor");

    const [deleted] = await db
      .delete(itineraryItems)
      .where(
        and(eq(itineraryItems.id, itemId), eq(itineraryItems.tripId, tripId))
      )
      .returning();

    if (!deleted) throw new NotFoundError("Activity not found");

    await notifyTripMembers({
      tripId,
      excludeUserId: session.user.id,
      type: "itinerary_deleted",
      title: `Itinerary updated in ${trip.name}`,
      body: `${session.user.name} removed "${deleted.title}" from the itinerary`,
      linkUrl: `/dashboard/trips/${tripId}/itinerary`,
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
