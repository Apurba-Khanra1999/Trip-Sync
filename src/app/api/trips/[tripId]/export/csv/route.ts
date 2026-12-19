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
import { computeMemberBalances } from "@/lib/finance";
import { handleApiError } from "@/lib/api-error";

function escapeCsv(val: string | number | null | undefined): string {
  const s = String(val ?? "");
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export async function GET(
  req: NextRequest,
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

    const exportType = req.nextUrl.searchParams.get("type") || "expenses";

    const [members, expenseRows, settlementRows] = await Promise.all([
      db
        .select({ userId: tripMembers.userId, name: user.name })
        .from(tripMembers)
        .innerJoin(user, eq(tripMembers.userId, user.id))
        .where(eq(tripMembers.tripId, tripId)),
      db
        .select()
        .from(expenses)
        .where(and(eq(expenses.tripId, tripId), isNull(expenses.deletedAt)))
        .orderBy(desc(expenses.expenseDate)),
      db
        .select()
        .from(settlements)
        .where(eq(settlements.tripId, tripId))
        .orderBy(desc(settlements.createdAt)),
    ]);

    const memberMap = new Map(members.map((m) => [m.userId, m.name]));
    const rows: string[] = [];

    if (exportType === "settlements") {
      rows.push("Date,Payer,Receiver,Amount,Currency,Status,Method,Reference");
      for (const s of settlementRows) {
        rows.push(
          [
            new Date(s.createdAt).toISOString().slice(0, 10),
            escapeCsv(memberMap.get(s.payerId)),
            escapeCsv(memberMap.get(s.receiverId)),
            (s.amountMinor / 100).toFixed(2),
            s.currency,
            s.status,
            escapeCsv(s.paymentMethod),
            escapeCsv(s.referenceNumber),
          ].join(",")
        );
      }
    } else if (exportType === "members") {
      const expenseIds = expenseRows.map((e) => e.id);
      const partRows =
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
          participants: partRows.filter((p) => p.expenseId === e.id),
        })),
        settlements: settlementRows,
      });

      rows.push("Member,Paid,Share,NetBalance,Currency");
      for (const b of balances) {
        rows.push(
          [
            escapeCsv(memberMap.get(b.userId)),
            (b.paidMinor / 100).toFixed(2),
            (b.shareMinor / 100).toFixed(2),
            (b.netBalanceMinor / 100).toFixed(2),
            trip.currency,
          ].join(",")
        );
      }
    } else {
      rows.push("Date,Title,Category,PaidBy,SplitMethod,Amount,Currency");
      for (const e of expenseRows) {
        rows.push(
          [
            new Date(e.expenseDate).toISOString().slice(0, 10),
            escapeCsv(e.title),
            escapeCsv(e.categoryName),
            escapeCsv(memberMap.get(e.paidById)),
            e.splitMethod,
            (e.amountMinor / 100).toFixed(2),
            e.currency,
          ].join(",")
        );
      }
    }

    const csvContent = rows.join("\n");
    return new NextResponse(csvContent, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="tripsync-${tripId.slice(0, 8)}-${exportType}.csv"`,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
