import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { tripInvitations } from "@/db/schema";
import { requireSession, requireTripAccess } from "@/lib/session";
import { handleApiError } from "@/lib/api-error";
import { createInvitation } from "@/services/trips.service";

const createInviteSchema = z.object({
  maxUses: z.number().int().min(1).max(1000).nullable().optional(),
  expiresInDays: z.number().int().min(1).max(365).nullable().optional(),
  requiresApproval: z.boolean().optional(),
});

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ tripId: string }> }
) {
  try {
    const session = await requireSession();
    const { tripId } = await context.params;
    await requireTripAccess(tripId, session.user.id, "admin");

    const invitations = await db
      .select({
        id: tripInvitations.id,
        code: tripInvitations.code,
        maxUses: tripInvitations.maxUses,
        usesCount: tripInvitations.usesCount,
        requiresApproval: tripInvitations.requiresApproval,
        expiresAt: tripInvitations.expiresAt,
        revokedAt: tripInvitations.revokedAt,
        createdAt: tripInvitations.createdAt,
      })
      .from(tripInvitations)
      .where(eq(tripInvitations.tripId, tripId))
      .orderBy(desc(tripInvitations.createdAt));

    return NextResponse.json({ invitations });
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
    await requireTripAccess(tripId, session.user.id, "admin");

    const body = await req.json().catch(() => ({}));
    const data = createInviteSchema.parse(body);

    const invitation = await createInvitation({
      tripId,
      userId: session.user.id,
      maxUses: data.maxUses ?? null,
      expiresInDays: data.expiresInDays ?? null,
      requiresApproval: data.requiresApproval ?? false,
    });

    return NextResponse.json({ invitation }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
