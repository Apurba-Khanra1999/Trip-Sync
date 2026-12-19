import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { memberTripBudgets } from "@/db/schema";
import { requireSession, requireTripAccess } from "@/lib/session";
import { handleApiError } from "@/lib/api-error";

const personalBudgetSchema = z.object({
  budgetMinor: z.number().int().min(0),
  alertThresholdPercent: z.number().int().min(10).max(100).default(80),
});

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ tripId: string }> }
) {
  try {
    const session = await requireSession();
    const { tripId } = await context.params;
    const { trip } = await requireTripAccess(
      tripId,
      session.user.id,
      "member"
    );

    const record = await db.query.memberTripBudgets.findFirst({
      where: and(
        eq(memberTripBudgets.tripId, tripId),
        eq(memberTripBudgets.userId, session.user.id)
      ),
    });

    return NextResponse.json({
      currency: trip.currency,
      personalBudget: record ?? null,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ tripId: string }> }
) {
  try {
    const session = await requireSession();
    const { tripId } = await context.params;
    await requireTripAccess(tripId, session.user.id, "member");

    const body = await req.json();
    const data = personalBudgetSchema.parse(body);

    const [saved] = await db
      .insert(memberTripBudgets)
      .values({
        tripId,
        userId: session.user.id,
        budgetMinor: data.budgetMinor,
        alertThresholdPercent: data.alertThresholdPercent,
      })
      .onConflictDoUpdate({
        target: [memberTripBudgets.tripId, memberTripBudgets.userId],
        set: {
          budgetMinor: data.budgetMinor,
          alertThresholdPercent: data.alertThresholdPercent,
        },
      })
      .returning();

    return NextResponse.json({ personalBudget: saved });
  } catch (error) {
    return handleApiError(error);
  }
}
