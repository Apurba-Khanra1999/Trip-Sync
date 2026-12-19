import { db } from "@/db";
import {
  notificationPreferences,
  notifications,
  tripMembers,
} from "@/db/schema";
import { getPusherServer } from "@/lib/realtime";
import { and, eq, inArray, ne } from "drizzle-orm";

interface CreateNotificationInput {
  userId: string;
  tripId?: string | null;
  type: string;
  title: string;
  body: string;
  linkUrl?: string;
  idempotencyKey?: string;
}

function isAllowedByPreferences(
  type: string,
  prefs:
    | {
        inAppMessages: boolean;
        inAppItinerary: boolean;
      }
    | undefined
): boolean {
  if (!prefs) return true;
  if (type === "chat_message" && !prefs.inAppMessages) return false;
  if (type.startsWith("itinerary") && !prefs.inAppItinerary) return false;
  return true;
}

export async function createNotification(input: CreateNotificationInput) {
  try {
    const prefs = await db.query.notificationPreferences.findFirst({
      where: eq(notificationPreferences.userId, input.userId),
      columns: {
        inAppMessages: true,
        inAppItinerary: true,
      },
    });

    if (!isAllowedByPreferences(input.type, prefs)) {
      return;
    }

    const [created] = await db
      .insert(notifications)
      .values({
        userId: input.userId,
        tripId: input.tripId ?? null,
        type: input.type,
        title: input.title,
        body: input.body,
        linkUrl: input.linkUrl ?? null,
        idempotencyKey: input.idempotencyKey ?? null,
      })
      .onConflictDoNothing({ target: notifications.idempotencyKey })
      .returning();

    if (created) {
      try {
        const pusher = getPusherServer();
        if (pusher) {
          await pusher.trigger(
            `private-user-${input.userId}`,
            "notification:new",
            {
              id: created.id,
              title: created.title,
              body: created.body,
              type: created.type,
              linkUrl: created.linkUrl,
            }
          );
        }
      } catch (pusherErr) {
        console.warn("[NotificationService] Pusher trigger failed:", pusherErr);
      }
    }
  } catch (err) {
    console.error("[NotificationService] Failed to create notification:", err);
  }
}

export async function notifyTripMembers(params: {
  tripId: string;
  excludeUserId?: string;
  type: string;
  title: string;
  body: string;
  linkUrl?: string;
  idempotencyPrefix?: string;
}) {
  const members = await db
    .select({ userId: tripMembers.userId })
    .from(tripMembers)
    .where(
      params.excludeUserId
        ? and(
            eq(tripMembers.tripId, params.tripId),
            ne(tripMembers.userId, params.excludeUserId)
          )
        : eq(tripMembers.tripId, params.tripId)
    );

  if (members.length === 0) return;

  const memberIds = members.map((m) => m.userId);
  const prefsRows = await db
    .select({
      userId: notificationPreferences.userId,
      inAppMessages: notificationPreferences.inAppMessages,
      inAppItinerary: notificationPreferences.inAppItinerary,
    })
    .from(notificationPreferences)
    .where(inArray(notificationPreferences.userId, memberIds));

  const prefsMap = new Map(prefsRows.map((p) => [p.userId, p]));

  const eligibleIds = memberIds.filter((uid) =>
    isAllowedByPreferences(params.type, prefsMap.get(uid))
  );

  if (eligibleIds.length === 0) return;

  const inserted = await db
    .insert(notifications)
    .values(
      eligibleIds.map((uid) => ({
        userId: uid,
        tripId: params.tripId,
        type: params.type,
        title: params.title,
        body: params.body,
        linkUrl: params.linkUrl ?? null,
        idempotencyKey: params.idempotencyPrefix
          ? `${params.idempotencyPrefix}:${uid}`
          : null,
      }))
    )
    .onConflictDoNothing({ target: notifications.idempotencyKey })
    .returning();

  const pusher = getPusherServer();
  if (pusher && inserted.length > 0) {
    await Promise.allSettled(
      inserted.map((n) =>
        pusher.trigger(`private-user-${n.userId}`, "notification:new", {
          id: n.id,
          title: n.title,
          body: n.body,
          type: n.type,
          linkUrl: n.linkUrl,
        })
      )
    );
  }
}
