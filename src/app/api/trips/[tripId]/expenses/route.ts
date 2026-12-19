import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  expenseAuditLogs,
  expenseParticipants,
  expenses,
  settlements,
  tripMembers,
  user,
} from "@/db/schema";
import { requireSession, requireTripAccess } from "@/lib/session";
import { computeMemberBalances, splitExpense } from "@/lib/finance";
import { AppError, handleApiError } from "@/lib/api-error";
import { logTripActivity } from "@/services/activity.service";
import { notifyTripMembers } from "@/services/notifications.service";

const createExpenseSchema = z.object({
  title: z.string().min(1).max(120),
  description: z.string().max(500).optional(),
  amountMinor: z.number().int().positive(),
  currency: z.string().min(3).max(5).optional(),
  categoryName: z.string().min(1).max(60),
  expenseDate: z.string().optional(),
  paidById: z.string().min(1),
  splitMethod: z.enum(["equal", "unequal", "percentage", "shares"]),
  receiptUrl: z.string().url().or(z.literal("")).optional(),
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

export async function GET(
  _req: NextRequest,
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

    const [expenseRows, memberRows, settlementRows] = await Promise.all([
      db
        .select()
        .from(expenses)
        .where(and(eq(expenses.tripId, tripId), isNull(expenses.deletedAt)))
        .orderBy(desc(expenses.expenseDate), desc(expenses.createdAt)),
      db
        .select({
          userId: tripMembers.userId,
          name: user.name,
          image: user.image,
        })
        .from(tripMembers)
        .innerJoin(user, eq(tripMembers.userId, user.id))
        .where(eq(tripMembers.tripId, tripId)),
      db.select().from(settlements).where(eq(settlements.tripId, tripId)),
    ]);

    const expenseIds = expenseRows.map((e) => e.id);
    const participantRows =
      expenseIds.length > 0
        ? await db
            .select()
            .from(expenseParticipants)
            .where(inArray(expenseParticipants.expenseId, expenseIds))
        : [];

    const memberMap = new Map(memberRows.map((m) => [m.userId, m]));

    const enrichedExpenses = expenseRows.map((e) => ({
      ...e,
      canManage: e.createdById === session.user.id || role === "owner",
      paidBy: memberMap.get(e.paidById) ?? {
        userId: e.paidById,
        name: "Member",
        image: null,
      },
      participants: participantRows
        .filter((p) => p.expenseId === e.id)
        .map((p) => ({
          ...p,
          user: memberMap.get(p.userId) ?? {
            userId: p.userId,
            name: "Member",
            image: null,
          },
        })),
    }));

    const balances = computeMemberBalances({
      memberIds: memberRows.map((m) => m.userId),
      expenses: enrichedExpenses.map((e) => ({
        paidById: e.paidById,
        amountMinor: e.amountMinor,
        participants: e.participants.map((p) => ({
          userId: p.userId,
          shareAmountMinor: p.shareAmountMinor,
        })),
      })),
      settlements: settlementRows,
    });

    const myBalance = balances.find((b) => b.userId === session.user.id);
    const totalExpensesMinor = expenseRows.reduce(
      (sum, e) => sum + e.amountMinor,
      0
    );

    return NextResponse.json({
      expenses: enrichedExpenses,
      members: memberRows,
      currency: trip.currency,
      myRole: role,
      currentUserId: session.user.id,
      summary: {
        totalExpensesMinor,
        myContributionMinor: myBalance?.paidMinor ?? 0,
        myShareMinor: myBalance?.shareMinor ?? 0,
        myNetBalanceMinor: myBalance?.netBalanceMinor ?? 0,
      },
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
    const { trip, role } = await requireTripAccess(
      tripId,
      session.user.id,
      "member"
    );

    const body = await req.json();
    const data = createExpenseSchema.parse(body);

    // Verify payer and all participants belong to this trip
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

    const created = await db.transaction(async (tx) => {
      const [expense] = await tx
        .insert(expenses)
        .values({
          tripId,
          title: data.title,
          description: data.description || null,
          amountMinor: data.amountMinor,
          currency: data.currency || trip.currency,
          categoryName: data.categoryName,
          expenseDate: data.expenseDate
            ? new Date(data.expenseDate)
            : new Date(),
          paidById: data.paidById,
          splitMethod: data.splitMethod,
          receiptUrl: data.receiptUrl || null,
          createdById: session.user.id,
        })
        .returning();

      await tx.insert(expenseParticipants).values(
        calculatedShares.map((s) => ({
          expenseId: expense.id,
          userId: s.userId,
          shareAmountMinor: s.shareAmountMinor,
          sharePercentage: s.sharePercentage,
          shareUnits: s.shareUnits,
        }))
      );

      await tx.insert(expenseAuditLogs).values({
        expenseId: expense.id,
        tripId,
        actorId: session.user.id,
        action: "created",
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
      actionType: "expense_added",
      entityType: "expense",
      entityId: created.id,
      summary: `added expense "${created.title}" (${created.currency} ${(
        created.amountMinor / 100
      ).toFixed(2)})`,
    });

    await notifyTripMembers({
      tripId,
      excludeUserId: session.user.id,
      type: "expense_created",
      title: `New expense in ${trip.name}`,
      body: `${session.user.name} added "${created.title}"`,
      linkUrl: `/dashboard/trips/${tripId}/expenses`,
      idempotencyPrefix: `exp-create-${created.id}`,
    });

    return NextResponse.json(
      { expense: created, shares: calculatedShares },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
