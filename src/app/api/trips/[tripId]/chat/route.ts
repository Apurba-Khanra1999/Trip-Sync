import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq, inArray, isNull, lt } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  chatAttachments,
  chatMessages,
  messageReactions,
  user,
} from "@/db/schema";
import { requireSession, requireTripAccess } from "@/lib/session";
import { ForbiddenError, handleApiError, NotFoundError } from "@/lib/api-error";
import { publishTripEvent } from "@/lib/realtime";
import { notifyTripMembers } from "@/services/notifications.service";

const postMessageSchema = z.object({
  content: z.string().min(1).max(2000),
  messageType: z
    .enum(["text", "image", "document", "location"])
    .default("text"),
  replyToId: z.string().uuid().nullable().optional(),
  pin: z.boolean().optional(),
  locationJson: z
    .object({
      name: z.string(),
      latitude: z.number(),
      longitude: z.number(),
    })
    .nullable()
    .optional(),
});

const patchMessageSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("edit"),
    messageId: z.string().uuid(),
    content: z.string().min(1).max(2000),
  }),
  z.object({
    action: z.literal("react"),
    messageId: z.string().uuid(),
    emoji: z.string().min(1).max(16),
  }),
  z.object({
    action: z.literal("delete"),
    messageId: z.string().uuid(),
  }),
  z.object({
    action: z.literal("toggle_pin"),
    messageId: z.string().uuid(),
  }),
]);

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ tripId: string }> }
) {
  try {
    const session = await requireSession();
    const { tripId } = await context.params;
    const { role } = await requireTripAccess(
      tripId,
      session.user.id,
      "member"
    );

    const before = req.nextUrl.searchParams.get("before");
    const limit = Math.min(
      50,
      Math.max(10, Number(req.nextUrl.searchParams.get("limit") || 30))
    );

    const [rows, pinnedRows] = await Promise.all([
      db
        .select({
          id: chatMessages.id,
          tripId: chatMessages.tripId,
          senderId: chatMessages.senderId,
          content: chatMessages.content,
          messageType: chatMessages.messageType,
          replyToId: chatMessages.replyToId,
          locationJson: chatMessages.locationJson,
          readByJson: chatMessages.readByJson,
          isPinned: chatMessages.isPinned,
          pinnedAt: chatMessages.pinnedAt,
          editedAt: chatMessages.editedAt,
          deletedAt: chatMessages.deletedAt,
          createdAt: chatMessages.createdAt,
          senderName: user.name,
          senderImage: user.image,
        })
        .from(chatMessages)
        .innerJoin(user, eq(chatMessages.senderId, user.id))
        .where(
          and(
            eq(chatMessages.tripId, tripId),
            isNull(chatMessages.deletedAt),
            before ? lt(chatMessages.createdAt, new Date(before)) : undefined
          )
        )
        .orderBy(desc(chatMessages.createdAt))
        .limit(limit),
      db
        .select({
          id: chatMessages.id,
          senderId: chatMessages.senderId,
          content: chatMessages.content,
          isPinned: chatMessages.isPinned,
          pinnedAt: chatMessages.pinnedAt,
          createdAt: chatMessages.createdAt,
          senderName: user.name,
          senderImage: user.image,
        })
        .from(chatMessages)
        .innerJoin(user, eq(chatMessages.senderId, user.id))
        .where(
          and(
            eq(chatMessages.tripId, tripId),
            eq(chatMessages.isPinned, true),
            isNull(chatMessages.deletedAt)
          )
        )
        .orderBy(desc(chatMessages.pinnedAt)),
    ]);

    const msgIds = rows.map((r) => r.id);
    const [attachments, reactions] =
      msgIds.length > 0
        ? await Promise.all([
            db
              .select()
              .from(chatAttachments)
              .where(inArray(chatAttachments.messageId, msgIds)),
            db
              .select()
              .from(messageReactions)
              .where(inArray(messageReactions.messageId, msgIds)),
          ])
        : [[], []];

    const messages = rows.reverse().map((m) => ({
      ...m,
      attachments: attachments.filter((a) => a.messageId === m.id),
      reactions: reactions.filter((r) => r.messageId === m.id),
    }));

    return NextResponse.json({
      messages,
      pinnedMessages: pinnedRows,
      isOwner: role === "owner",
      hasMore: rows.length === limit,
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
    const data = postMessageSchema.parse(body);

    const shouldPin = Boolean(data.pin);
    if (shouldPin && role !== "owner") {
      throw new ForbiddenError(
        "Only the trip owner can publish pinned messages"
      );
    }

    const [created] = await db
      .insert(chatMessages)
      .values({
        tripId,
        senderId: session.user.id,
        content: data.content,
        messageType: data.messageType,
        replyToId: data.replyToId ?? null,
        locationJson: data.locationJson ?? null,
        readByJson: [session.user.id],
        isPinned: shouldPin,
        pinnedById: shouldPin ? session.user.id : null,
        pinnedAt: shouldPin ? new Date() : null,
      })
      .returning();

    const payload = {
      ...created,
      senderName: session.user.name,
      senderImage: session.user.image ?? null,
      attachments: [],
      reactions: [],
    };

    await publishTripEvent(tripId, "chat:message", payload);

    await notifyTripMembers({
      tripId,
      excludeUserId: session.user.id,
      type: shouldPin ? "pinned_message" : "new_message",
      title: shouldPin
        ? `Pinned update in ${trip.name}`
        : `New message in ${trip.name}`,
      body: `${session.user.name}: ${data.content.slice(0, 80)}`,
      linkUrl: `/dashboard/trips/${tripId}/chat`,
      idempotencyPrefix: `chat-msg-${created.id}`,
    });

    return NextResponse.json({ message: payload }, { status: 201 });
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
    const { role } = await requireTripAccess(tripId, session.user.id, "member");

    const body = await req.json();
    const data = patchMessageSchema.parse(body);

    const existing = await db.query.chatMessages.findFirst({
      where: and(
        eq(chatMessages.id, data.messageId),
        eq(chatMessages.tripId, tripId)
      ),
    });
    if (!existing) throw new NotFoundError("Message not found");

    if (data.action === "toggle_pin") {
      if (role !== "owner") {
        throw new ForbiddenError(
          "Only the trip owner can pin or unpin messages"
        );
      }
      const nextPinned = !existing.isPinned;
      const [updated] = await db
        .update(chatMessages)
        .set({
          isPinned: nextPinned,
          pinnedById: nextPinned ? session.user.id : null,
          pinnedAt: nextPinned ? new Date() : null,
        })
        .where(eq(chatMessages.id, data.messageId))
        .returning();

      await publishTripEvent(tripId, "chat:pin", updated);
      return NextResponse.json({ message: updated });
    }

    if (data.action === "edit") {
      if (existing.senderId !== session.user.id) {
        throw new ForbiddenError("You can only edit your own messages");
      }
      const [updated] = await db
        .update(chatMessages)
        .set({ content: data.content, editedAt: new Date() })
        .where(eq(chatMessages.id, data.messageId))
        .returning();
      await publishTripEvent(tripId, "chat:update", updated);
      return NextResponse.json({ message: updated });
    }

    if (data.action === "delete") {
      if (
        existing.senderId !== session.user.id &&
        role !== "owner" &&
        role !== "admin"
      ) {
        throw new ForbiddenError("Cannot delete this message");
      }
      await db
        .update(chatMessages)
        .set({ deletedAt: new Date(), isPinned: false })
        .where(eq(chatMessages.id, data.messageId));
      await publishTripEvent(tripId, "chat:delete", { id: data.messageId });
      return NextResponse.json({ ok: true });
    }

    // react
    const existingReaction = await db.query.messageReactions.findFirst({
      where: and(
        eq(messageReactions.messageId, data.messageId),
        eq(messageReactions.userId, session.user.id),
        eq(messageReactions.emoji, data.emoji)
      ),
    });

    if (existingReaction) {
      await db
        .delete(messageReactions)
        .where(eq(messageReactions.id, existingReaction.id));
    } else {
      await db.insert(messageReactions).values({
        messageId: data.messageId,
        userId: session.user.id,
        emoji: data.emoji,
      });
    }

    await publishTripEvent(tripId, "chat:reaction", {
      messageId: data.messageId,
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
