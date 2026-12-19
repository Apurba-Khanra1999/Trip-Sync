import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { notifications, trips } from "@/db/schema";
import { requireSession } from "@/lib/session";
import { handleApiError } from "@/lib/api-error";

export async function GET() {
  try {
    const session = await requireSession();

    const [items, countRows] = await Promise.all([
      db
        .select({
          id: notifications.id,
          userId: notifications.userId,
          tripId: notifications.tripId,
          tripName: trips.name,
          type: notifications.type,
          title: notifications.title,
          body: notifications.body,
          linkUrl: notifications.linkUrl,
          isRead: notifications.isRead,
          readAt: notifications.readAt,
          createdAt: notifications.createdAt,
        })
        .from(notifications)
        .leftJoin(trips, eq(notifications.tripId, trips.id))
        .where(eq(notifications.userId, session.user.id))
        .orderBy(desc(notifications.createdAt))
        .limit(100),
      db
        .select({
          totalCount: sql<number>`count(*)::int`,
          unreadCount: sql<number>`count(*) filter (where ${notifications.isRead} = false)::int`,
        })
        .from(notifications)
        .where(eq(notifications.userId, session.user.id)),
    ]);

    return NextResponse.json({
      notifications: items,
      unreadCount: countRows[0]?.unreadCount ?? 0,
      totalCount: countRows[0]?.totalCount ?? items.length,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

const bulkPatchSchema = z
  .object({
    ids: z.array(z.string().uuid()).optional(),
    isRead: z.boolean().optional(),
  })
  .optional();

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireSession();
    let parsed: z.infer<typeof bulkPatchSchema> = undefined;
    try {
      const text = await req.text();
      if (text) parsed = bulkPatchSchema.parse(JSON.parse(text));
    } catch {
      parsed = undefined;
    }

    const nextRead = parsed?.isRead ?? true;
    const ids = parsed?.ids;

    if (ids && ids.length > 0) {
      await db
        .update(notifications)
        .set({ isRead: nextRead, readAt: nextRead ? new Date() : null })
        .where(
          and(
            eq(notifications.userId, session.user.id),
            inArray(notifications.id, ids)
          )
        );
    } else {
      await db
        .update(notifications)
        .set({ isRead: true, readAt: new Date() })
        .where(
          and(
            eq(notifications.userId, session.user.id),
            eq(notifications.isRead, false)
          )
        );
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const session = await requireSession();
    const scope = req.nextUrl.searchParams.get("scope") || "read";

    if (scope === "all") {
      await db
        .delete(notifications)
        .where(eq(notifications.userId, session.user.id));
    } else {
      await db
        .delete(notifications)
        .where(
          and(
            eq(notifications.userId, session.user.id),
            eq(notifications.isRead, true)
          )
        );
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
