import { NextRequest, NextResponse } from "next/server";
import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { itineraryDays, itineraryItems } from "@/db/schema";
import { requireSession, requireTripAccess } from "@/lib/session";
import { handleApiError, NotFoundError } from "@/lib/api-error";
import { logTripActivity } from "@/services/activity.service";
import { notifyTripMembers } from "@/services/notifications.service";

const createItemSchema = z.object({
  action: z.literal("add_item").default("add_item"),
  dayId: z.string().uuid(),
  title: z.string().min(1).max(120),
  description: z.string().max(1000).optional(),
  location: z.string().max(200).optional(),
  latitude: z.number().nullable().optional(),
  longitude: z.number().nullable().optional(),
  startTime: z.string().max(20).optional(),
  endTime: z.string().max(20).optional(),
  estimatedDurationMinutes: z.number().int().min(0).nullable().optional(),
  estimatedCostMinor: z.number().int().min(0).optional(),
  category: z.string().default("sightseeing"),
  notes: z.string().max(1000).optional(),
  bookingConfirmation: z.string().max(200).optional(),
});

const addDaySchema = z.object({
  action: z.literal("add_day"),
  title: z.string().min(1).max(120).optional(),
});

const reorderSchema = z.object({
  items: z.array(
    z.object({
      id: z.string().uuid(),
      dayId: z.string().uuid(),
      sortOrder: z.number().int().min(0),
    })
  ),
});

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ tripId: string }> }
) {
  try {
    const session = await requireSession();
    const { tripId } = await context.params;
    await requireTripAccess(tripId, session.user.id, "member");

    const [days, items] = await Promise.all([
      db
        .select()
        .from(itineraryDays)
        .where(eq(itineraryDays.tripId, tripId))
        .orderBy(asc(itineraryDays.dayNumber)),
      db
        .select()
        .from(itineraryItems)
        .where(eq(itineraryItems.tripId, tripId))
        .orderBy(asc(itineraryItems.sortOrder), asc(itineraryItems.startTime)),
    ]);

    return NextResponse.json({ days, items });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ tripId: string }> }
) {
  try {
    const session = await requireSession();
    const { tripId } = await context.params;
    const { trip } = await requireTripAccess(
      tripId,
      session.user.id,
      "editor"
    );

    const body = await req.json();

    if (body?.action === "add_day") {
      const parsed = addDaySchema.parse(body);
      const existingDays = await db
        .select()
        .from(itineraryDays)
        .where(eq(itineraryDays.tripId, tripId))
        .orderBy(asc(itineraryDays.dayNumber));

      const nextNum =
        existingDays.length > 0
          ? existingDays[existingDays.length - 1].dayNumber + 1
          : 1;
      const lastDate =
        existingDays.length > 0
          ? new Date(existingDays[existingDays.length - 1].date)
          : new Date(trip.startDate);
      const nextDate = new Date(
        lastDate.getTime() + (existingDays.length > 0 ? 86_400_000 : 0)
      );

      const [day] = await db
        .insert(itineraryDays)
        .values({
          tripId,
          dayNumber: nextNum,
          date: nextDate,
          title:
            parsed.title || `Day ${String(nextNum).padStart(2, "0")} — Explore`,
        })
        .returning();

      return NextResponse.json({ day }, { status: 201 });
    }

    const data = createItemSchema.parse(body);
    const day = await db.query.itineraryDays.findFirst({
      where: and(
        eq(itineraryDays.id, data.dayId),
        eq(itineraryDays.tripId, tripId)
      ),
    });
    if (!day) throw new NotFoundError("Itinerary day not found");

    const existingItems = await db
      .select({ id: itineraryItems.id })
      .from(itineraryItems)
      .where(eq(itineraryItems.dayId, data.dayId));

    const [item] = await db
      .insert(itineraryItems)
      .values({
        tripId,
        dayId: data.dayId,
        title: data.title,
        description: data.description || null,
        location: data.location || null,
        latitude: data.latitude ?? null,
        longitude: data.longitude ?? null,
        startTime: data.startTime || null,
        endTime: data.endTime || null,
        estimatedDurationMinutes: data.estimatedDurationMinutes ?? null,
        estimatedCostMinor: data.estimatedCostMinor ?? 0,
        category: data.category,
        notes: data.notes || null,
        bookingConfirmation: data.bookingConfirmation || null,
        sortOrder: existingItems.length,
        createdById: session.user.id,
      })
      .returning();

    await logTripActivity({
      tripId,
      actorId: session.user.id,
      actionType: "itinerary_updated",
      entityType: "itinerary_item",
      entityId: item.id,
      summary: `added "${item.title}" to Day ${String(day.dayNumber).padStart(2, "0")}`,
    });

    await notifyTripMembers({
      tripId,
      excludeUserId: session.user.id,
      type: "itinerary_updated",
      title: `Itinerary updated in ${trip.name}`,
      body: `${session.user.name} added "${item.title}"`,
      linkUrl: `/dashboard/trips/${tripId}/itinerary`,
      idempotencyPrefix: `itin-add-${item.id}`,
    });

    return NextResponse.json({ item }, { status: 201 });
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
    await requireTripAccess(tripId, session.user.id, "editor");

    const body = await req.json();
    const { items } = reorderSchema.parse(body);

    await db.transaction(async (tx) => {
      for (const entry of items) {
        await tx
          .update(itineraryItems)
          .set({ dayId: entry.dayId, sortOrder: entry.sortOrder })
          .where(
            and(
              eq(itineraryItems.id, entry.id),
              eq(itineraryItems.tripId, tripId)
            )
          );
      }
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
