import { cache } from "react";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/db";
import {
  notificationPreferences,
  tripMembers,
  trips,
  user,
  userProfiles,
} from "@/db/schema";
import {
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} from "@/lib/api-error";

import { hasMinRole, type TripRole } from "@/lib/rbac";

export { hasMinRole, type TripRole };

const syncedUserCache = new Map<
  string,
  {
    id: string;
    name: string;
    email: string;
    emailVerified: boolean;
    image: string | null;
    createdAt: Date;
    updatedAt: Date;
  }
>();

async function syncNeonUserToAppDb(neonUser: {
  id: string;
  name?: string | null;
  email: string;
  emailVerified?: boolean;
  image?: string | null;
}) {
  const cached = syncedUserCache.get(neonUser.id);
  if (cached) {
    return cached;
  }

  const existingById = await db.query.user.findFirst({
    where: eq(user.id, neonUser.id),
  });

  if (existingById) {
    syncedUserCache.set(neonUser.id, existingById);
    return existingById;
  }

  const displayName = neonUser.name || neonUser.email.split("@")[0] || "Traveler";

  const [inserted] = await db
    .insert(user)
    .values({
      id: neonUser.id,
      name: displayName,
      email: neonUser.email,
      emailVerified: Boolean(neonUser.emailVerified),
      image: neonUser.image ?? null,
    })
    .onConflictDoNothing()
    .returning();

  const resolved =
    inserted ??
    (await db.query.user.findFirst({
      where: eq(user.id, neonUser.id),
    })) ??
    (await db.query.user.findFirst({
      where: eq(user.email, neonUser.email),
    }));

  if (resolved) {
    await ensureUserProfile(resolved.id, resolved.name);
    await db
      .insert(notificationPreferences)
      .values({ userId: resolved.id })
      .onConflictDoNothing();
  }

  const finalUser = resolved ?? {
    id: neonUser.id,
    name: displayName,
    email: neonUser.email,
    emailVerified: Boolean(neonUser.emailVerified),
    image: neonUser.image ?? null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  syncedUserCache.set(neonUser.id, finalUser);
  return finalUser;
}

export const getServerSession = cache(async () => {
  try {
    const { data } = await auth.getSession();
    if (!data?.user) return null;

    const syncedUser = await syncNeonUserToAppDb(data.user);
    return {
      user: syncedUser,
      session: data.session,
    };
  } catch {
    return null;
  }
});

export async function requireSession() {
  const session = await getServerSession();
  if (!session?.user) {
    throw new UnauthorizedError();
  }
  return session;
}

export async function requirePageSession(redirectTo = "/login") {
  const session = await getServerSession();
  if (!session?.user) {
    redirect(redirectTo);
  }
  return session;
}

export async function ensureUserProfile(userId: string, name: string) {
  const existing = await db.query.userProfiles.findFirst({
    where: eq(userProfiles.userId, userId),
  });
  if (existing) return existing;

  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "")
    .slice(0, 14);
  const username = `${base || "traveler"}_${userId.slice(0, 6).toLowerCase()}`;

  const [created] = await db
    .insert(userProfiles)
    .values({
      userId,
      username,
      preferredCurrency: "INR",
      preferredTimezone: "Asia/Kolkata",
    })
    .onConflictDoNothing()
    .returning();

  return (
    created ??
    (await db.query.userProfiles.findFirst({
      where: eq(userProfiles.userId, userId),
    }))
  );
}

export async function requireTripAccess(
  tripId: string,
  userId: string,
  minRole: TripRole = "member"
) {
  const trip = await db.query.trips.findFirst({
    where: eq(trips.id, tripId),
  });

  if (!trip) {
    throw new NotFoundError("Trip not found");
  }

  const membership = await db.query.tripMembers.findFirst({
    where: and(
      eq(tripMembers.tripId, tripId),
      eq(tripMembers.userId, userId)
    ),
  });

  if (!membership) {
    throw new ForbiddenError("You are not a member of this trip");
  }

  const role = membership.role as TripRole;
  if (!hasMinRole(role, minRole)) {
    throw new ForbiddenError(
      `This action requires ${minRole} permissions or higher`
    );
  }

  return { trip, membership, role };
}
