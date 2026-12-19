import { NextRequest, NextResponse } from "next/server";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  categoryBudgets,
  expenses,
  expenseParticipants,
  memberTripBudgets,
  settlements,
  tripBudgets,
  tripMembers,
  trips,
  user,
} from "@/db/schema";
import { requireSession, requireTripAccess } from "@/lib/session";
import { computeMemberBalances } from "@/lib/finance";
import { handleApiError } from "@/lib/api-error";

const updateBudgetSchema = z.object({
  totalBudgetMinor: z.number().int().min(0),
  alertThresholdPercent: z.number().int().min(10).max(100).default(80),
  categories: z
    .array(
      z.object({
        categoryName: z.string().min(1),
        budgetMinor: z.number().int().min(0),
      })
    )
    .optional(),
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

    const [expenseRows, memberRows, settlementRows, budgetRow, personalBudgetRow] =
      await Promise.all([
        db
          .select()
          .from(expenses)
          .where(and(eq(expenses.tripId, tripId), isNull(expenses.deletedAt))),
        db
          .select({
            userId: tripMembers.userId,
            name: user.name,
          })
          .from(tripMembers)
          .innerJoin(user, eq(tripMembers.userId, user.id))
          .where(eq(tripMembers.tripId, tripId)),
        db.select().from(settlements).where(eq(settlements.tripId, tripId)),
        db.query.tripBudgets.findFirst({
          where: eq(tripBudgets.tripId, tripId),
        }),
        db.query.memberTripBudgets.findFirst({
          where: and(
            eq(memberTripBudgets.tripId, tripId),
            eq(memberTripBudgets.userId, session.user.id)
          ),
        }),
      ]);

    const catBudgetRows = budgetRow
      ? await db
          .select()
          .from(categoryBudgets)
          .where(eq(categoryBudgets.tripBudgetId, budgetRow.id))
      : [];

    const expenseIds = expenseRows.map((e) => e.id);
    const participantRows =
      expenseIds.length > 0
        ? await db
            .select()
            .from(expenseParticipants)
            .where(inArray(expenseParticipants.expenseId, expenseIds))
        : [];

    const totalExpensesMinor = expenseRows.reduce(
      (s, e) => s + e.amountMinor,
      0
    );
    const totalBudgetMinor =
      budgetRow?.totalBudgetMinor ?? trip.estimatedBudgetMinor ?? 0;
    const alertThresholdPercent = budgetRow?.alertThresholdPercent ?? 80;

    // Category breakdown
    const catMap = new Map<string, number>();
    for (const e of expenseRows) {
      catMap.set(
        e.categoryName,
        (catMap.get(e.categoryName) ?? 0) + e.amountMinor
      );
    }
    const catBudgetMap = new Map(
      catBudgetRows.map((cb) => [cb.categoryName, cb.budgetMinor])
    );

    const categoryBreakdown = Array.from(catMap.entries())
      .map(([category, amountMinor]) => ({
        category,
        amountMinor,
        budgetMinor: catBudgetMap.get(category) ?? 0,
      }))
      .sort((a, b) => b.amountMinor - a.amountMinor);

    // Daily spending
    const dailyMap = new Map<string, number>();
    for (const e of expenseRows) {
      const day = new Date(e.expenseDate).toISOString().slice(0, 10);
      dailyMap.set(day, (dailyMap.get(day) ?? 0) + e.amountMinor);
    }
    const dailySpending = Array.from(dailyMap.entries())
      .map(([date, amountMinor]) => ({ date, amountMinor }))
      .sort((a, b) => a.date.localeCompare(b.date));

    // Member spending
    const balances = computeMemberBalances({
      memberIds: memberRows.map((m) => m.userId),
      expenses: expenseRows.map((e) => ({
        paidById: e.paidById,
        amountMinor: e.amountMinor,
        participants: participantRows
          .filter((p) => p.expenseId === e.id)
          .map((p) => ({
            userId: p.userId,
            shareAmountMinor: p.shareAmountMinor,
          })),
      })),
      settlements: settlementRows,
    });

    const memberMap = new Map(memberRows.map((m) => [m.userId, m.name]));
    const memberSpending = balances.map((b) => ({
      userId: b.userId,
      name: memberMap.get(b.userId) ?? "Member",
      paidMinor: b.paidMinor,
      shareMinor: b.shareMinor,
    }));

    const highestCategory = categoryBreakdown[0]?.category ?? "None";
    const highestContributor =
      [...memberSpending].sort((a, b) => b.paidMinor - a.paidMinor)[0]?.name ??
      "None";

    const dayCount = Math.max(1, dailySpending.length);
    const averageDailyExpenseMinor = Math.round(totalExpensesMinor / dayCount);
    const remainingBudgetMinor = totalBudgetMinor - totalExpensesMinor;
    const budgetUtilizationPercent =
      totalBudgetMinor > 0
        ? Math.round((totalExpensesMinor / totalBudgetMinor) * 100)
        : 0;
    const pendingSettlementsCount = settlementRows.filter(
      (s) => s.status === "pending"
    ).length;

    const myBalance = balances.find((b) => b.userId === session.user.id);
    const myShareMinor = myBalance?.shareMinor ?? 0;
    const myPaidMinor = myBalance?.paidMinor ?? 0;
    const personalBudgetMinor = personalBudgetRow?.budgetMinor ?? 0;
    const personalAlertThreshold =
      personalBudgetRow?.alertThresholdPercent ?? 80;
    const personalRemainingMinor = personalBudgetMinor - myShareMinor;
    const personalUtilizationPercent =
      personalBudgetMinor > 0
        ? Math.round((myShareMinor / personalBudgetMinor) * 100)
        : 0;

    return NextResponse.json({
      currency: trip.currency,
      myRole: role,
      summary: {
        totalExpensesMinor,
        averageDailyExpenseMinor,
        highestSpendingCategory: highestCategory,
        highestContributingMember: highestContributor,
        totalBudgetMinor,
        remainingBudgetMinor,
        budgetUtilizationPercent,
        alertThresholdPercent,
        pendingSettlementsCount,
      },
      personalBudget: {
        budgetMinor: personalBudgetMinor,
        alertThresholdPercent: personalAlertThreshold,
        myShareMinor,
        myPaidMinor,
        remainingMinor: personalRemainingMinor,
        utilizationPercent: personalUtilizationPercent,
        isConfigured: Boolean(personalBudgetRow && personalBudgetMinor > 0),
      },
      categoryBreakdown,
      memberSpending,
      dailySpending,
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
    const { trip } = await requireTripAccess(tripId, session.user.id, "admin");

    const body = await req.json();
    const data = updateBudgetSchema.parse(body);

    await db.transaction(async (tx) => {
      await tx
        .update(trips)
        .set({ estimatedBudgetMinor: data.totalBudgetMinor })
        .where(eq(trips.id, tripId));

      const [budget] = await tx
        .insert(tripBudgets)
        .values({
          tripId,
          totalBudgetMinor: data.totalBudgetMinor,
          currency: trip.currency,
          alertThresholdPercent: data.alertThresholdPercent,
        })
        .onConflictDoUpdate({
          target: tripBudgets.tripId,
          set: {
            totalBudgetMinor: data.totalBudgetMinor,
            alertThresholdPercent: data.alertThresholdPercent,
          },
        })
        .returning();

      if (data.categories) {
        await tx
          .delete(categoryBudgets)
          .where(eq(categoryBudgets.tripBudgetId, budget.id));
        if (data.categories.length > 0) {
          await tx.insert(categoryBudgets).values(
            data.categories.map((c) => ({
              tripBudgetId: budget.id,
              categoryName: c.categoryName,
              budgetMinor: c.budgetMinor,
            }))
          );
        }
      }
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
