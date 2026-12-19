import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { notifications } from "@/db/schema";
import { requireSession } from "@/lib/session";
import { handleApiError, NotFoundError } from "@/lib/api-error";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession();
    const { id } = await context.params;

    let nextRead = true;
    try {
      const text = await req.text();
      if (text) {
        const body = JSON.parse(text);
        if (typeof body?.isRead === "boolean") {
          nextRead = body.isRead;
        }
      }
    } catch {
      nextRead = true;
    }

    const [updated] = await db
      .update(notifications)
      .set({ isRead: nextRead, readAt: nextRead ? new Date() : null })
      .where(
        and(eq(notifications.id, id), eq(notifications.userId, session.user.id))
      )
      .returning();

    if (!updated) throw new NotFoundError("Notification not found");
    return NextResponse.json({ notification: updated });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession();
    const { id } = await context.params;

    const [deleted] = await db
      .delete(notifications)
      .where(
        and(eq(notifications.id, id), eq(notifications.userId, session.user.id))
      )
      .returning();

    if (!deleted) throw new NotFoundError("Notification not found");
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
