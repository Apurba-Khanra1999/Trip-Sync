import { NextRequest, NextResponse } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  expenses,
  expenseParticipants,
  settlements,
  tripMembers,
  user,
  userProfiles,
} from "@/db/schema";
import { requireSession, requireTripAccess } from "@/lib/session";
import { computeMemberBalances } from "@/lib/finance";
import { ForbiddenError, handleApiError, NotFoundError } from "@/lib/api-error";
import { logTripActivity } from "@/services/activity.service";
import { createNotification } from "@/services/notifications.service";

const updateRoleSchema = z.object({
  targetUserId: z.string().min(1),
  role: z.enum(["owner", "admin", "editor", "member"]),
});

const removeMemberSchema = z.object({
  targetUserId: z.string().min(1),
});

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ tripId: string }> }
) {
  try {
    const session = await requireSession();
    const { tripId } = await context.params;
    await requireTripAccess(tripId, session.user.id, "member");

    const members = await db
      .select({
        id: tripMembers.id,
        userId: tripMembers.userId,
        role: tripMembers.role,
        joinedAt: tripMembers.joinedAt,
        name: user.name,
        email: user.email,
        image: user.image,
        username: userProfiles.username,
      })
      .from(tripMembers)
      .innerJoin(user, eq(tripMembers.userId, user.id))
      .leftJoin(userProfiles, eq(user.id, userProfiles.userId))
      .where(eq(tripMembers.tripId, tripId));

    const tripExpenses = await db
      .select()
      .from(expenses)
      .where(and(eq(expenses.tripId, tripId), isNull(expenses.deletedAt)));

    const participantRows =
      tripExpenses.length > 0
        ? await db
            .select()
            .from(expenseParticipants)
            .where(eq(expenseParticipants.expenseId, tripExpenses[0].id))
        : [];

    // Fetch all participants for all trip expenses
    const allParticipants = await db
      .select({
        expenseId: expenseParticipants.expenseId,
        userId: expenseParticipants.userId,
        shareAmountMinor: expenseParticipants.shareAmountMinor,
      })
      .from(expenseParticipants)
      .innerJoin(expenses, eq(expenseParticipants.expenseId, expenses.id))
      .where(and(eq(expenses.tripId, tripId), isNull(expenses.deletedAt)));

    void participantRows;

    const tripSettlements = await db
      .select()
      .from(settlements)
      .where(eq(settlements.tripId, tripId));

    const balances = computeMemberBalances({
      memberIds: members.map((m) => m.userId),
      expenses: tripExpenses.map((e) => ({
        paidById: e.paidById,
        amountMinor: e.amountMinor,
        participants: allParticipants.filter((p) => p.expenseId === e.id),
      })),
      settlements: tripSettlements,
    });

    const balanceMap = new Map(balances.map((b) => [b.userId, b]));

    const enriched = members.map((m) => {
      const b = balanceMap.get(m.userId);
      return {
        ...m,
        paidMinor: b?.paidMinor ?? 0,
        shareMinor: b?.shareMinor ?? 0,
        netBalanceMinor: b?.netBalanceMinor ?? 0,
      };
    });

    return NextResponse.json({ members: enriched });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ tripId: string }> }
) {
  try {
    const session = await requireSession();
    const { tripId } = await context.params;
    const { role: actorRole, trip } = await requireTripAccess(
      tripId,
      session.user.id,
      "admin"
    );

    const body = await req.json();
    const data = updateRoleSchema.parse(body);

    const target = await db.query.tripMembers.findFirst({
      where: and(
        eq(tripMembers.tripId, tripId),
        eq(tripMembers.userId, data.targetUserId)
      ),
    });
    if (!target) throw new NotFoundError("Member not found");

    if (target.role === "owner" && actorRole !== "owner") {
      throw new ForbiddenError("Only the trip owner can change owner role");
    }
    if (data.role === "owner") {
      if (actorRole !== "owner") {
        throw new ForbiddenError("Only the owner can transfer ownership");
      }
      await db.transaction(async (tx) => {
        await tx
          .update(tripMembers)
          .set({ role: "admin" })
          .where(
            and(
              eq(tripMembers.tripId, tripId),
              eq(tripMembers.userId, session.user.id)
            )
          );
        await tx
          .update(tripMembers)
          .set({ role: "owner" })
          .where(
            and(
              eq(tripMembers.tripId, tripId),
              eq(tripMembers.userId, data.targetUserId)
            )
          );
      });
    } else {
      await db
        .update(tripMembers)
        .set({ role: data.role })
        .where(
          and(
            eq(tripMembers.tripId, tripId),
            eq(tripMembers.userId, data.targetUserId)
          )
        );
    }

    await logTripActivity({
      tripId,
      actorId: session.user.id,
      actionType: "member_role_updated",
      entityType: "member",
      entityId: data.targetUserId,
      summary: `changed a member's role to ${data.role}`,
    });

    if (data.targetUserId !== session.user.id) {
      await createNotification({
        userId: data.targetUserId,
        tripId,
        type: "member_role_updated",
        title: `Role updated in ${trip.name}`,
        body: `${session.user.name} changed your trip role to ${data.role}`,
        linkUrl: `/dashboard/trips/${tripId}/members`,
      });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ tripId: string }> }
) {
  try {
    const session = await requireSession();
    const { tripId } = await context.params;
    const { role: actorRole, trip } = await requireTripAccess(
      tripId,
      session.user.id,
      "admin"
    );

    const body = await req.json();
    const { targetUserId } = removeMemberSchema.parse(body);

    const target = await db.query.tripMembers.findFirst({
      where: and(
        eq(tripMembers.tripId, tripId),
        eq(tripMembers.userId, targetUserId)
      ),
    });
    if (!target) throw new NotFoundError("Member not found");

    if (target.role === "owner") {
      throw new ForbiddenError("Cannot remove the trip owner");
    }
    if (target.role === "admin" && actorRole !== "owner") {
      throw new ForbiddenError("Only the trip owner can remove an admin");
    }

    await db
      .delete(tripMembers)
      .where(
        and(
          eq(tripMembers.tripId, tripId),
          eq(tripMembers.userId, targetUserId)
        )
      );

    await logTripActivity({
      tripId,
      actorId: session.user.id,
      actionType: "member_removed",
      entityType: "member",
      entityId: targetUserId,
      summary: `removed a member from the trip`,
    });

    if (targetUserId !== session.user.id) {
      await createNotification({
        userId: targetUserId,
        tripId: null,
        type: "member_removed",
        title: `Removed from ${trip.name}`,
        body: `${session.user.name} removed you from "${trip.name}"`,
        linkUrl: `/dashboard/trips`,
      });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
