import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import { db } from "@/db";
import {
  expenses,
  expenseParticipants,
  settlements,
  tripMembers,
  user,
} from "@/db/schema";
import { requireSession, requireTripAccess } from "@/lib/session";
import { computeMemberBalances, simplifyDebts } from "@/lib/finance";
import { handleApiError } from "@/lib/api-error";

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

    const [members, expenseRows, settlementRows] = await Promise.all([
      db
        .select({
          userId: tripMembers.userId,
          name: user.name,
          image: user.image,
          role: tripMembers.role,
        })
        .from(tripMembers)
        .innerJoin(user, eq(tripMembers.userId, user.id))
        .where(eq(tripMembers.tripId, tripId)),
      db
        .select()
        .from(expenses)
        .where(and(eq(expenses.tripId, tripId), isNull(expenses.deletedAt))),
      db
        .select()
        .from(settlements)
        .where(eq(settlements.tripId, tripId))
        .orderBy(desc(settlements.createdAt)),
    ]);

    const expenseIds = expenseRows.map((e) => e.id);
    const participantRows =
      expenseIds.length > 0
        ? await db
            .select()
            .from(expenseParticipants)
            .where(inArray(expenseParticipants.expenseId, expenseIds))
        : [];

    const balances = computeMemberBalances({
      memberIds: members.map((m) => m.userId),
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

    const suggestedTransfers = simplifyDebts(balances);
    const memberMap = new Map(members.map((m) => [m.userId, m]));

    const hasCreatedExpense = expenseRows.some(
      (e) => e.createdById === session.user.id
    );
    const canViewAll = role === "owner" || hasCreatedExpense;

    const visibleBalances = canViewAll
      ? balances
      : balances.filter((b) => b.userId === session.user.id);

    const visibleTransfers = canViewAll
      ? suggestedTransfers
      : suggestedTransfers.filter(
          (t) =>
            t.fromUserId === session.user.id || t.toUserId === session.user.id
        );

    const visibleSettlements = canViewAll
      ? settlementRows
      : settlementRows.filter(
          (s) =>
            s.payerId === session.user.id || s.receiverId === session.user.id
        );

    return NextResponse.json({
      currency: trip.currency,
      canViewAll,
      currentUserId: session.user.id,
      members,
      balances: visibleBalances.map((b) => ({
        ...b,
        user: memberMap.get(b.userId) ?? {
          userId: b.userId,
          name: "Member",
          image: null,
        },
      })),
      suggestedTransfers: visibleTransfers.map((t) => ({
        ...t,
        fromUser: memberMap.get(t.fromUserId),
        toUser: memberMap.get(t.toUserId),
      })),
      settlements: visibleSettlements.map((s) => ({
        ...s,
        payer: memberMap.get(s.payerId),
        receiver: memberMap.get(s.receiverId),
      })),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
