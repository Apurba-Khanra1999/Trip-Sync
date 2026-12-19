import { NextRequest, NextResponse } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { expenses, settlements, tripMembers } from "@/db/schema";
import { requireSession, requireTripAccess } from "@/lib/session";
import { AppError, ForbiddenError, handleApiError } from "@/lib/api-error";
import { logTripActivity } from "@/services/activity.service";
import { createNotification } from "@/services/notifications.service";

const createSettlementSchema = z.object({
  payerId: z.string().min(1),
  receiverId: z.string().min(1),
  amountMinor: z.number().int().positive(),
  paymentMethod: z.string().max(60).optional(),
  referenceNumber: z.string().max(100).optional(),
  proofUrl: z.string().url().or(z.literal("")).optional(),
  notes: z.string().max(500).optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ tripId: string }> }
) {
  try {
    const session = await requireSession();
    const { tripId } = await context.params;
    const { trip, role } = await requireTripAccess(
      tripId,
      session.user.id,
      "member"
    );

    const body = await req.json();
    const data = createSettlementSchema.parse(body);

    if (data.payerId === data.receiverId) {
      throw new AppError("Payer and receiver must be different members", 400);
    }

    const members = await db
      .select({ userId: tripMembers.userId })
      .from(tripMembers)
      .where(eq(tripMembers.tripId, tripId));
    const memberSet = new Set(members.map((m) => m.userId));

    if (!memberSet.has(data.payerId) || !memberSet.has(data.receiverId)) {
      throw new AppError("Both payer and receiver must be trip members", 400);
    }

    if (
      role !== "owner" &&
      data.payerId !== session.user.id &&
      data.receiverId !== session.user.id
    ) {
      const createdExpense = await db.query.expenses.findFirst({
        where: and(
          eq(expenses.tripId, tripId),
          eq(expenses.createdById, session.user.id),
          isNull(expenses.deletedAt)
        ),
      });
      if (!createdExpense) {
        throw new ForbiddenError(
          "You can only record settlements involving yourself"
        );
      }
    }

    const [created] = await db
      .insert(settlements)
      .values({
        tripId,
        payerId: data.payerId,
        receiverId: data.receiverId,
        amountMinor: data.amountMinor,
        currency: trip.currency,
        status: "pending",
        paymentMethod: data.paymentMethod || null,
        referenceNumber: data.referenceNumber || null,
        proofUrl: data.proofUrl || null,
        notes: data.notes || null,
      })
      .returning();

    await createNotification({
      userId: data.receiverId,
      tripId,
      type: "settlement_requested",
      title: `Settlement recorded in ${trip.name}`,
      body: `${session.user.name} recorded a payment of ${trip.currency} ${(
        data.amountMinor / 100
      ).toFixed(2)}. Please confirm once received.`,
      linkUrl: `/dashboard/trips/${tripId}/balances`,
    });

    await logTripActivity({
      tripId,
      actorId: session.user.id,
      actionType: "settlement_recorded",
      entityType: "settlement",
      entityId: created.id,
      summary: `recorded a settlement payment of ${trip.currency} ${(
        data.amountMinor / 100
      ).toFixed(2)}`,
    });

    return NextResponse.json({ settlement: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
