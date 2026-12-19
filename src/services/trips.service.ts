import crypto from "node:crypto";
import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  categoryBudgets,
  expenses,
  expenseParticipants,
  itineraryDays,
  settlements,
  tripBudgets,
  tripDestinations,
  tripInvitations,
  tripJoinRequests,
  tripMembers,
  trips,
  user,
} from "@/db/schema";
import { computeMemberBalances } from "@/lib/finance";
import { computeTripStatus } from "@/lib/utils";
import { AppError, ConflictError, NotFoundError } from "@/lib/api-error";
import { logTripActivity } from "@/services/activity.service";
import { createNotification } from "@/services/notifications.service";

export function hashInvitationToken(raw: string): string {
  return crypto.createHash("sha256").update(raw.trim()).digest("hex");
}

export function generateInviteCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let suffix = "";
  const bytes = crypto.randomBytes(6);
  for (let i = 0; i < 6; i++) {
    suffix += chars[bytes[i] % chars.length];
  }
  return `TRP-${suffix}`;
}

export const DEFAULT_COVER_IMAGES = [
  "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1200&q=80",
  "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1200&q=80",
  "https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?auto=format&fit=crop&w=1200&q=80",
  "https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=1200&q=80",
];

export async function getUserTripsSummary(userId: string) {
  const memberships = await db
    .select({
      tripId: tripMembers.tripId,
      role: tripMembers.role,
    })
    .from(tripMembers)
    .where(eq(tripMembers.userId, userId));

  if (memberships.length === 0) {
    return {
      trips: [],
      stats: {
        totalTrips: 0,
        upcomingTrips: 0,
        ongoingTrips: 0,
        totalPersonalExpensesMinor: 0,
        outstandingBalanceMinor: 0,
      },
    };
  }

  const tripIds = memberships.map((m) => m.tripId);
  const roleByTrip = new Map(memberships.map((m) => [m.tripId, m.role]));

  const tripRows = await db
    .select()
    .from(trips)
    .where(inArray(trips.id, tripIds))
    .orderBy(desc(trips.startDate));

  const memberRows = await db
    .select({
      tripId: tripMembers.tripId,
      userId: user.id,
      name: user.name,
      image: user.image,
      role: tripMembers.role,
    })
    .from(tripMembers)
    .innerJoin(user, eq(tripMembers.userId, user.id))
    .where(inArray(tripMembers.tripId, tripIds));

  const expenseRows = await db
    .select({
      id: expenses.id,
      tripId: expenses.tripId,
      amountMinor: expenses.amountMinor,
      paidById: expenses.paidById,
    })
    .from(expenses)
    .where(and(inArray(expenses.tripId, tripIds), isNull(expenses.deletedAt)));

  const expenseIds = expenseRows.map((e) => e.id);
  const participantRows =
    expenseIds.length > 0
      ? await db
          .select({
            expenseId: expenseParticipants.expenseId,
            userId: expenseParticipants.userId,
            shareAmountMinor: expenseParticipants.shareAmountMinor,
          })
          .from(expenseParticipants)
          .where(inArray(expenseParticipants.expenseId, expenseIds))
      : [];

  const settlementRows = await db
    .select({
      tripId: settlements.tripId,
      payerId: settlements.payerId,
      receiverId: settlements.receiverId,
      amountMinor: settlements.amountMinor,
      status: settlements.status,
    })
    .from(settlements)
    .where(inArray(settlements.tripId, tripIds));

  let totalPersonalExpensesMinor = 0;
  let outstandingBalanceMinor = 0;
  let upcomingTrips = 0;
  let ongoingTrips = 0;

  const partsByExpense = new Map<
    string,
    Array<{ userId: string; shareAmountMinor: number }>
  >();
  for (const p of participantRows) {
    const arr = partsByExpense.get(p.expenseId) ?? [];
    arr.push({ userId: p.userId, shareAmountMinor: p.shareAmountMinor });
    partsByExpense.set(p.expenseId, arr);
  }

  const enrichedTrips = tripRows.map((t) => {
    const members = memberRows.filter((m) => m.tripId === t.id);
    const tripExpenses = expenseRows.filter((e) => e.tripId === t.id);
    const tripSettlements = settlementRows.filter((s) => s.tripId === t.id);

    const totalExpensesMinor = tripExpenses.reduce(
      (sum, e) => sum + e.amountMinor,
      0
    );

    const balances = computeMemberBalances({
      memberIds: members.map((m) => m.userId),
      expenses: tripExpenses.map((e) => ({
        paidById: e.paidById,
        amountMinor: e.amountMinor,
        participants: partsByExpense.get(e.id) ?? [],
      })),
      settlements: tripSettlements,
    });

    const myBalance = balances.find((b) => b.userId === userId);
    if (myBalance) {
      totalPersonalExpensesMinor += myBalance.shareMinor;
      outstandingBalanceMinor += myBalance.netBalanceMinor;
    }

    const computedStatus = computeTripStatus(
      t.startDate,
      t.endDate,
      t.status,
      t.archivedAt
    );

    if (computedStatus === "upcoming" || computedStatus === "planning") {
      upcomingTrips++;
    } else if (computedStatus === "ongoing") {
      ongoingTrips++;
    }

    return {
      ...t,
      computedStatus,
      myRole: roleByTrip.get(t.id) ?? "member",
      isCreator: t.createdById === userId,
      memberCount: members.length,
      members: members.slice(0, 5),
      totalExpensesMinor,
      myNetBalanceMinor: myBalance?.netBalanceMinor ?? 0,
    };
  });

  return {
    trips: enrichedTrips,
    stats: {
      totalTrips: enrichedTrips.length,
      upcomingTrips,
      ongoingTrips,
      totalPersonalExpensesMinor,
      outstandingBalanceMinor,
    },
  };
}

export async function createTripWithDefaults(input: {
  userId: string;
  name: string;
  description?: string;
  coverImage?: string;
  visibility?: "private" | "invite_only";
  startDate: Date;
  endDate: Date;
  primaryDestination: string;
  additionalDestinations?: string[];
  timezone?: string;
  currency?: string;
  estimatedBudgetMinor?: number;
  categoryBudgets?: Array<{ categoryName: string; budgetMinor: number }>;
  inviteEmails?: string[];
}) {
  if (input.endDate < input.startDate) {
    throw new AppError("End date must be on or after start date", 400);
  }

  const cover =
    input.coverImage ||
    DEFAULT_COVER_IMAGES[Math.floor(Math.random() * DEFAULT_COVER_IMAGES.length)];

  const computedStatus = computeTripStatus(
    input.startDate,
    input.endDate,
    "planning",
    null
  );

  const result = await db.transaction(async (tx) => {
    const [trip] = await tx
      .insert(trips)
      .values({
        name: input.name,
        description: input.description || null,
        coverImage: cover,
        visibility: input.visibility ?? "invite_only",
        status: computedStatus,
        startDate: input.startDate,
        endDate: input.endDate,
        primaryDestination: input.primaryDestination,
        timezone: input.timezone ?? "Asia/Kolkata",
        currency: input.currency ?? "INR",
        estimatedBudgetMinor: input.estimatedBudgetMinor ?? 0,
        createdById: input.userId,
      })
      .returning();

    await tx.insert(tripMembers).values({
      tripId: trip.id,
      userId: input.userId,
      role: "owner",
    });

    const destNames = [
      input.primaryDestination,
      ...(input.additionalDestinations ?? []).filter(
        (d) => d.trim() && d.trim() !== input.primaryDestination
      ),
    ];

    if (destNames.length > 0) {
      await tx.insert(tripDestinations).values(
        destNames.map((name, idx) => ({
          tripId: trip.id,
          name: name.trim(),
          sortOrder: idx,
        }))
      );
    }

    // Generate day-wise itinerary days
    const startUtc = Date.UTC(
      input.startDate.getUTCFullYear(),
      input.startDate.getUTCMonth(),
      input.startDate.getUTCDate()
    );
    const endUtc = Date.UTC(
      input.endDate.getUTCFullYear(),
      input.endDate.getUTCMonth(),
      input.endDate.getUTCDate()
    );
    const totalDays = Math.min(
      60,
      Math.max(1, Math.round((endUtc - startUtc) / 86_400_000) + 1)
    );

    const dayValues = Array.from({ length: totalDays }).map((_, i) => ({
      tripId: trip.id,
      dayNumber: i + 1,
      date: new Date(startUtc + i * 86_400_000),
      title:
        i === 0
          ? `Arrival in ${input.primaryDestination}`
          : i === totalDays - 1
            ? `Departure from ${input.primaryDestination}`
            : `Day ${String(i + 1).padStart(2, "0")} — Explore`,
    }));

    await tx.insert(itineraryDays).values(dayValues);

    // Budget
    if ((input.estimatedBudgetMinor ?? 0) > 0) {
      const [budget] = await tx
        .insert(tripBudgets)
        .values({
          tripId: trip.id,
          totalBudgetMinor: input.estimatedBudgetMinor!,
          currency: input.currency ?? "INR",
        })
        .returning();

      if (input.categoryBudgets && input.categoryBudgets.length > 0) {
        await tx.insert(categoryBudgets).values(
          input.categoryBudgets.map((cb) => ({
            tripBudgetId: budget.id,
            categoryName: cb.categoryName,
            budgetMinor: cb.budgetMinor,
          }))
        );
      }
    }

    // Initial invitation code
    const code = generateInviteCode();
    await tx.insert(tripInvitations).values({
      tripId: trip.id,
      code,
      tokenHash: hashInvitationToken(code),
      createdById: input.userId,
      requiresApproval: false,
    });

    return { trip, invitationCode: code };
  });

  await logTripActivity({
    tripId: result.trip.id,
    actorId: input.userId,
    actionType: "trip_created",
    entityType: "trip",
    entityId: result.trip.id,
    summary: `created trip "${result.trip.name}" to ${result.trip.primaryDestination}`,
  });

  return result;
}

export async function createInvitation(input: {
  tripId: string;
  userId: string;
  maxUses?: number | null;
  expiresInDays?: number | null;
  requiresApproval?: boolean;
}) {
  const code = generateInviteCode();
  const expiresAt =
    input.expiresInDays && input.expiresInDays > 0
      ? new Date(Date.now() + input.expiresInDays * 86_400_000)
      : null;

  const [invitation] = await db
    .insert(tripInvitations)
    .values({
      tripId: input.tripId,
      code,
      tokenHash: hashInvitationToken(code),
      createdById: input.userId,
      maxUses: input.maxUses ?? null,
      requiresApproval: input.requiresApproval ?? false,
      expiresAt,
    })
    .returning();

  await logTripActivity({
    tripId: input.tripId,
    actorId: input.userId,
    actionType: "invitation_generated",
    entityType: "invitation",
    entityId: invitation.id,
    summary: `generated a new trip invitation (${code})`,
  });

  return invitation;
}

export async function joinTripWithCodeOrToken(input: {
  codeOrToken: string;
  userId: string;
  userName: string;
}) {
  const normalized = input.codeOrToken.trim().toUpperCase();
  const tokenHash = hashInvitationToken(normalized);

  const invitation = await db.query.tripInvitations.findFirst({
    where: eq(tripInvitations.tokenHash, tokenHash),
  });

  if (!invitation) {
    throw new NotFoundError("Invalid invitation code or link");
  }

  if (invitation.revokedAt) {
    throw new AppError("This invitation has been revoked", 400);
  }

  if (invitation.expiresAt && invitation.expiresAt < new Date()) {
    throw new AppError("This invitation has expired", 400);
  }

  if (
    invitation.maxUses !== null &&
    invitation.usesCount >= invitation.maxUses
  ) {
    throw new AppError("This invitation has reached its maximum uses", 400);
  }

  const trip = await db.query.trips.findFirst({
    where: eq(trips.id, invitation.tripId),
  });
  if (!trip) throw new NotFoundError("Trip no longer exists");

  const existingMember = await db.query.tripMembers.findFirst({
    where: and(
      eq(tripMembers.tripId, trip.id),
      eq(tripMembers.userId, input.userId)
    ),
  });
  if (existingMember) {
    throw new ConflictError("You are already a member of this trip");
  }

  if (invitation.requiresApproval) {
    const existingReq = await db.query.tripJoinRequests.findFirst({
      where: and(
        eq(tripJoinRequests.tripId, trip.id),
        eq(tripJoinRequests.userId, input.userId)
      ),
    });

    if (existingReq && existingReq.status === "pending") {
      return { status: "pending" as const, trip };
    }

    await db
      .insert(tripJoinRequests)
      .values({
        tripId: trip.id,
        userId: input.userId,
        invitationId: invitation.id,
        status: "pending",
      })
      .onConflictDoUpdate({
        target: [tripJoinRequests.tripId, tripJoinRequests.userId],
        set: { status: "pending", invitationId: invitation.id },
      });

    await createNotification({
      userId: trip.createdById,
      tripId: trip.id,
      type: "join_request",
      title: "New trip join request",
      body: `${input.userName} requested to join ${trip.name}`,
      linkUrl: `/dashboard/trips/${trip.id}/members`,
    });

    return { status: "pending" as const, trip };
  }

  await db.transaction(async (tx) => {
    await tx.insert(tripMembers).values({
      tripId: trip.id,
      userId: input.userId,
      role: "member",
    });

    await tx
      .update(tripInvitations)
      .set({ usesCount: sql`${tripInvitations.usesCount} + 1` })
      .where(eq(tripInvitations.id, invitation.id));
  });

  await logTripActivity({
    tripId: trip.id,
    actorId: input.userId,
    actionType: "member_joined",
    entityType: "member",
    entityId: input.userId,
    summary: `joined the trip via invitation`,
  });

  await createNotification({
    userId: trip.createdById,
    tripId: trip.id,
    type: "member_joined",
    title: "New trip member",
    body: `${input.userName} joined ${trip.name}`,
    linkUrl: `/dashboard/trips/${trip.id}/members`,
  });

  return { status: "joined" as const, trip };
}
