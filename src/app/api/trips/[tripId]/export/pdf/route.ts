import { NextRequest, NextResponse } from "next/server";
import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { db } from "@/db";
import {
  expenses,
  expenseParticipants,
  itineraryDays,
  itineraryItems,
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
    const { trip } = await requireTripAccess(
      tripId,
      session.user.id,
      "member"
    );

    const [members, expenseRows, settlementRows, days, items] =
      await Promise.all([
        db
          .select({ userId: tripMembers.userId, name: user.name })
          .from(tripMembers)
          .innerJoin(user, eq(tripMembers.userId, user.id))
          .where(eq(tripMembers.tripId, tripId)),
        db
          .select()
          .from(expenses)
          .where(and(eq(expenses.tripId, tripId), isNull(expenses.deletedAt))),
        db.select().from(settlements).where(eq(settlements.tripId, tripId)),
        db
          .select()
          .from(itineraryDays)
          .where(eq(itineraryDays.tripId, tripId))
          .orderBy(asc(itineraryDays.dayNumber)),
        db
          .select()
          .from(itineraryItems)
          .where(eq(itineraryItems.tripId, tripId))
          .orderBy(asc(itineraryItems.sortOrder)),
      ]);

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
    const suggested = simplifyDebts(balances);
    const memberMap = new Map(members.map((m) => [m.userId, m.name]));

    const pdfDoc = await PDFDocument.create();
    const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

    let page = pdfDoc.addPage([595, 842]);
    let y = 795;

    const writeLine = (
      text: string,
      size = 10,
      isBold = false,
      color = rgb(0.07, 0.09, 0.15)
    ) => {
      if (y < 55) {
        page = pdfDoc.addPage([595, 842]);
        y = 795;
      }
      // Replace non-WinAnsi characters safely
      const safe = text.replace(/[^\x20-\x7E]/g, " ");
      page.drawText(safe, {
        x: 45,
        y,
        size,
        font: isBold ? boldFont : font,
        color,
      });
      y -= size + 7;
    };

    writeLine("TripSync - Complete Trip Report", 18, true, rgb(0.31, 0.27, 0.9));
    writeLine(`${trip.name} (${trip.primaryDestination})`, 13, true);
    writeLine(
      `Dates: ${new Date(trip.startDate).toLocaleDateString()} - ${new Date(
        trip.endDate
      ).toLocaleDateString()} | Currency: ${trip.currency}`,
      10
    );
    y -= 8;

    const totalMinor = expenseRows.reduce((s, e) => s + e.amountMinor, 0);
    writeLine("Financial Summary", 12, true);
    writeLine(
      `Total Expenses: ${trip.currency} ${(totalMinor / 100).toFixed(2)} | Budget: ${trip.currency} ${(
        trip.estimatedBudgetMinor / 100
      ).toFixed(2)}`
    );
    y -= 6;

    writeLine("Member Balances", 12, true);
    for (const b of balances) {
      const name = memberMap.get(b.userId) ?? "Member";
      writeLine(
        `- ${name}: Paid ${(b.paidMinor / 100).toFixed(2)} | Share ${(
          b.shareMinor / 100
        ).toFixed(2)} | Net ${(b.netBalanceMinor / 100).toFixed(2)} ${trip.currency}`
      );
    }
    y -= 6;

    writeLine("Suggested Settlements", 12, true);
    if (suggested.length === 0) {
      writeLine("All members are settled.");
    } else {
      for (const s of suggested) {
        writeLine(
          `- ${memberMap.get(s.fromUserId) ?? "Member"} -> ${
            memberMap.get(s.toUserId) ?? "Member"
          }: ${(s.amountMinor / 100).toFixed(2)} ${trip.currency}`
        );
      }
    }
    y -= 6;

    writeLine("Itinerary Highlights", 12, true);
    for (const day of days) {
      writeLine(`Day ${day.dayNumber}: ${day.title}`, 10, true);
      const dayItems = items.filter((i) => i.dayId === day.id);
      for (const item of dayItems) {
        writeLine(
          `  * ${item.startTime || ""} ${item.title}${
            item.location ? ` (${item.location})` : ""
          }`
        );
      }
    }

    const pdfBytes = await pdfDoc.save();
    return new NextResponse(Buffer.from(pdfBytes), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="tripsync-report-${tripId.slice(0, 8)}.pdf"`,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
