import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { tripEmergencyContacts } from "@/db/schema";
import { requireSession, requireTripAccess } from "@/lib/session";
import { handleApiError, NotFoundError } from "@/lib/api-error";

const updateContactSchema = z.object({
  name: z.string().min(2).max(120).optional(),
  category: z
    .enum([
      "emergency",
      "medical",
      "embassy",
      "transport",
      "accommodation",
      "insurance",
      "other",
    ])
    .optional(),
  phone: z.string().max(40).nullable().optional(),
  email: z.string().email().or(z.literal("")).nullable().optional(),
  address: z.string().max(240).nullable().optional(),
  notes: z.string().max(500).nullable().optional(),
  isPrimary: z.boolean().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ tripId: string; contactId: string }> }
) {
  try {
    const session = await requireSession();
    const { tripId, contactId } = await context.params;
    await requireTripAccess(tripId, session.user.id, "owner");

    const body = await req.json();
    const data = updateContactSchema.parse(body);

    const [updated] = await db
      .update(tripEmergencyContacts)
      .set({
        ...(data.name !== undefined ? { name: data.name.trim() } : {}),
        ...(data.category !== undefined ? { category: data.category } : {}),
        ...(data.phone !== undefined ? { phone: data.phone || null } : {}),
        ...(data.email !== undefined ? { email: data.email || null } : {}),
        ...(data.address !== undefined
          ? { address: data.address || null }
          : {}),
        ...(data.notes !== undefined ? { notes: data.notes || null } : {}),
        ...(data.isPrimary !== undefined ? { isPrimary: data.isPrimary } : {}),
      })
      .where(
        and(
          eq(tripEmergencyContacts.id, contactId),
          eq(tripEmergencyContacts.tripId, tripId)
        )
      )
      .returning();

    if (!updated) throw new NotFoundError("Emergency contact not found");
    return NextResponse.json({ contact: updated });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ tripId: string; contactId: string }> }
) {
  try {
    const session = await requireSession();
    const { tripId, contactId } = await context.params;
    await requireTripAccess(tripId, session.user.id, "owner");

    const [deleted] = await db
      .delete(tripEmergencyContacts)
      .where(
        and(
          eq(tripEmergencyContacts.id, contactId),
          eq(tripEmergencyContacts.tripId, tripId)
        )
      )
      .returning();

    if (!deleted) throw new NotFoundError("Emergency contact not found");
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
