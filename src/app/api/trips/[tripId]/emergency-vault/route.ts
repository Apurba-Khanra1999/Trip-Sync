import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { tripEmergencyContacts } from "@/db/schema";
import { requireSession, requireTripAccess } from "@/lib/session";
import { handleApiError } from "@/lib/api-error";
import { logTripActivity } from "@/services/activity.service";
import { notifyTripMembers } from "@/services/notifications.service";

const CATEGORIES = [
  "emergency",
  "medical",
  "embassy",
  "transport",
  "accommodation",
  "insurance",
  "other",
] as const;

const createContactSchema = z.object({
  name: z.string().min(2, "Contact name is required").max(120),
  category: z.enum(CATEGORIES).default("emergency"),
  phone: z.string().max(40).optional(),
  email: z.string().email().or(z.literal("")).optional(),
  address: z.string().max(240).optional(),
  notes: z.string().max(500).optional(),
  isPrimary: z.boolean().default(false),
});

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ tripId: string }> }
) {
  try {
    const session = await requireSession();
    const { tripId } = await context.params;
    const { role } = await requireTripAccess(
      tripId,
      session.user.id,
      "member"
    );

    const contacts = await db
      .select()
      .from(tripEmergencyContacts)
      .where(eq(tripEmergencyContacts.tripId, tripId))
      .orderBy(
        desc(tripEmergencyContacts.isPrimary),
        desc(tripEmergencyContacts.createdAt)
      );

    return NextResponse.json({
      contacts,
      isOwner: role === "owner",
    });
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
    // ONLY trip owner can add to Emergency Information Vault
    const { trip } = await requireTripAccess(tripId, session.user.id, "owner");

    const body = await req.json();
    const data = createContactSchema.parse(body);

    const [created] = await db
      .insert(tripEmergencyContacts)
      .values({
        tripId,
        createdById: session.user.id,
        name: data.name.trim(),
        category: data.category,
        phone: data.phone?.trim() || null,
        email: data.email?.trim() || null,
        address: data.address?.trim() || null,
        notes: data.notes?.trim() || null,
        isPrimary: data.isPrimary,
      })
      .returning();

    await logTripActivity({
      tripId,
      actorId: session.user.id,
      actionType: "emergency_contact_added",
      entityType: "emergency_contact",
      entityId: created.id,
      summary: `added emergency contact "${created.name}"`,
    });

    await notifyTripMembers({
      tripId,
      excludeUserId: session.user.id,
      type: "emergency_vault_updated",
      title: `Emergency Vault updated in ${trip.name}`,
      body: `${session.user.name} added "${created.name}" to the Emergency Vault`,
      linkUrl: `/dashboard/trips/${tripId}/vault`,
      idempotencyPrefix: `vault:${created.id}`,
    });

    return NextResponse.json({ contact: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
