import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { tripDocuments } from "@/db/schema";
import { requireSession, requireTripAccess } from "@/lib/session";
import { ForbiddenError, handleApiError, NotFoundError } from "@/lib/api-error";
import { deleteTripFile } from "@/lib/storage";

const renameSchema = z.object({
  title: z.string().min(1).max(120),
  category: z.string().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ tripId: string; docId: string }> }
) {
  try {
    const session = await requireSession();
    const { tripId, docId } = await context.params;
    const { role } = await requireTripAccess(tripId, session.user.id, "member");

    const existing = await db.query.tripDocuments.findFirst({
      where: and(
        eq(tripDocuments.id, docId),
        eq(tripDocuments.tripId, tripId)
      ),
    });
    if (!existing) throw new NotFoundError("Document not found");

    if (
      existing.uploadedById !== session.user.id &&
      role !== "owner" &&
      role !== "admin" &&
      role !== "editor"
    ) {
      throw new ForbiddenError("Cannot edit this document");
    }

    const body = await req.json();
    const data = renameSchema.parse(body);

    const [updated] = await db
      .update(tripDocuments)
      .set(data)
      .where(eq(tripDocuments.id, docId))
      .returning();

    return NextResponse.json({ document: updated });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ tripId: string; docId: string }> }
) {
  try {
    const session = await requireSession();
    const { tripId, docId } = await context.params;
    const { role } = await requireTripAccess(tripId, session.user.id, "member");

    const existing = await db.query.tripDocuments.findFirst({
      where: and(
        eq(tripDocuments.id, docId),
        eq(tripDocuments.tripId, tripId)
      ),
    });
    if (!existing) throw new NotFoundError("Document not found");

    if (
      existing.uploadedById !== session.user.id &&
      role !== "owner" &&
      role !== "admin"
    ) {
      throw new ForbiddenError("Cannot delete this document");
    }

    await deleteTripFile(existing.fileKey);
    await db.delete(tripDocuments).where(eq(tripDocuments.id, docId));

    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
