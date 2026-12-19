import { NextRequest, NextResponse } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  expenseAuditLogs,
  expenseParticipants,
  expenses,
  tripMembers,
} from "@/db/schema";
import { requireSession, requireTripAccess } from "@/lib/session";
import { splitExpense } from "@/lib/finance";
import {
  AppError,
  ForbiddenError,
  handleApiError,
  NotFoundError,
} from "@/lib/api-error";
import { logTripActivity } from "@/services/activity.service";
import { notifyTripMembers } from "@/services/notifications.service";

const updateExpenseSchema = z.object({
  title: z.string().min(1).max(120),
  description: z.string().max(500).nullable().optional(),
  amountMinor: z.number().int().positive(),
  categoryName: z.string().min(1).max(60),
  expenseDate: z.string().optional(),
  paidById: z.string().min(1),
  splitMethod: z.enum(["equal", "unequal", "percentage", "shares"]),
  participants: z
    .array(
      z.object({
        userId: z.string().min(1),
        amountMinor: z.number().int().min(0).optional(),
        percentageBps: z.number().int().min(0).max(10000).optional(),
        shareUnits: z.number().int().min(1).optional(),
      })
    )
    .min(1),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ tripId: string; expenseId: string }> }
) {
  try {
    const session = await requireSession();
    const { tripId, expenseId } = await context.params;
    const { trip, role } = await requireTripAccess(
      tripId,
      session.user.id,
      "member"
    );

    const existing = await db.query.expenses.findFirst({
      where: and(
        eq(expenses.id, expenseId),
        eq(expenses.tripId, tripId),
        isNull(expenses.deletedAt)
      ),
    });

    if (!existing) throw new NotFoundError("Expense not found");

    const canManage =
      existing.createdById === session.user.id || role === "owner";
    if (!canManage) {
      throw new ForbiddenError(
        "Only the expense creator or trip owner can manage this expense"
      );
    }

    const body = await req.json();
    const data = updateExpenseSchema.parse(body);

    const members = await db
      .select({ userId: tripMembers.userId })
      .from(tripMembers)
      .where(eq(tripMembers.tripId, tripId));
    const memberSet = new Set(members.map((m) => m.userId));

    if (!memberSet.has(data.paidById)) {
      throw new AppError("Payer must be a member of this trip", 400);
    }
    for (const p of data.participants) {
      if (!memberSet.has(p.userId)) {
        throw new AppError("All participants must be members of this trip", 400);
      }
    }

    const calculatedShares = splitExpense({
      totalMinor: data.amountMinor,
      splitMethod: data.splitMethod,
      participants: data.participants,
    });

    const updated = await db.transaction(async (tx) => {
      const previousParticipants = await tx
        .select()
        .from(expenseParticipants)
        .where(eq(expenseParticipants.expenseId, expenseId));

      const [expense] = await tx
        .update(expenses)
        .set({
          title: data.title,
          description: data.description ?? null,
          amountMinor: data.amountMinor,
          categoryName: data.categoryName,
          expenseDate: data.expenseDate
            ? new Date(data.expenseDate)
            : existing.expenseDate,
          paidById: data.paidById,
          splitMethod: data.splitMethod,
        })
        .where(eq(expenses.id, expenseId))
        .returning();

      await tx
        .delete(expenseParticipants)
        .where(eq(expenseParticipants.expenseId, expenseId));

      await tx.insert(expenseParticipants).values(
        calculatedShares.map((s) => ({
          expenseId,
          userId: s.userId,
          shareAmountMinor: s.shareAmountMinor,
          sharePercentage: s.sharePercentage,
          shareUnits: s.shareUnits,
        }))
      );

      await tx.insert(expenseAuditLogs).values({
        expenseId,
        tripId,
        actorId: session.user.id,
        action: "updated",
        previousData: {
          title: existing.title,
          amountMinor: existing.amountMinor,
          splitMethod: existing.splitMethod,
          shares: previousParticipants,
        },
        newData: {
          title: expense.title,
          amountMinor: expense.amountMinor,
          splitMethod: expense.splitMethod,
          shares: calculatedShares,
        },
      });

      return expense;
    });

    await logTripActivity({
      tripId,
      actorId: session.user.id,
      actionType: "expense_updated",
      entityType: "expense",
      entityId: expenseId,
      summary: `updated expense "${updated.title}" (${updated.currency} ${(
        updated.amountMinor / 100
      ).toFixed(2)})`,
    });

    await notifyTripMembers({
      tripId,
      excludeUserId: session.user.id,
      type: "expense_updated",
      title: `Expense updated in ${trip.name}`,
      body: `${session.user.name} updated "${updated.title}"`,
      linkUrl: `/dashboard/trips/${tripId}/expenses`,
    });

    return NextResponse.json({ expense: updated, shares: calculatedShares });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ tripId: string; expenseId: string }> }
) {
  try {
    const session = await requireSession();
    const { tripId, expenseId } = await context.params;
    const { role, trip } = await requireTripAccess(
      tripId,
      session.user.id,
      "member"
    );

    const existing = await db.query.expenses.findFirst({
      where: and(
        eq(expenses.id, expenseId),
        eq(expenses.tripId, tripId),
        isNull(expenses.deletedAt)
      ),
    });

    if (!existing) throw new NotFoundError("Expense not found");

    const canManage =
      existing.createdById === session.user.id || role === "owner";
    if (!canManage) {
      throw new ForbiddenError(
        "Only the expense creator or trip owner can manage this expense"
      );
    }

    await db.transaction(async (tx) => {
      await tx
        .update(expenses)
        .set({ deletedAt: new Date() })
        .where(eq(expenses.id, expenseId));

      await tx.insert(expenseAuditLogs).values({
        expenseId,
        tripId,
        actorId: session.user.id,
        action: "deleted",
        previousData: {
          title: existing.title,
          amountMinor: existing.amountMinor,
        },
      });
    });

    await logTripActivity({
      tripId,
      actorId: session.user.id,
      actionType: "expense_deleted",
      entityType: "expense",
      entityId: expenseId,
      summary: `deleted expense "${existing.title}"`,
    });

    await notifyTripMembers({
      tripId,
      excludeUserId: session.user.id,
      type: "expense_deleted",
      title: `Expense removed in ${trip.name}`,
      body: `${session.user.name} deleted expense "${existing.title}"`,
      linkUrl: `/dashboard/trips/${tripId}/expenses`,
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
