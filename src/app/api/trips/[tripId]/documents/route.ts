import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { tripDocuments, user } from "@/db/schema";
import { requireSession, requireTripAccess } from "@/lib/session";
import { AppError, handleApiError } from "@/lib/api-error";
import { storeTripFile, validateUploadedFile } from "@/lib/storage";
import { logTripActivity } from "@/services/activity.service";
import { notifyTripMembers } from "@/services/notifications.service";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ tripId: string }> }
) {
  try {
    const session = await requireSession();
    const { tripId } = await context.params;
    const { trip } = await requireTripAccess(tripId, session.user.id, "member");

    const docs = await db
      .select({
        id: tripDocuments.id,
        tripId: tripDocuments.tripId,
        title: tripDocuments.title,
        description: tripDocuments.description,
        category: tripDocuments.category,
        fileName: tripDocuments.fileName,
        mimeType: tripDocuments.mimeType,
        fileSize: tripDocuments.fileSize,
        uploadedById: tripDocuments.uploadedById,
        uploaderName: user.name,
        createdAt: tripDocuments.createdAt,
      })
      .from(tripDocuments)
      .innerJoin(user, eq(tripDocuments.uploadedById, user.id))
      .where(eq(tripDocuments.tripId, tripId))
      .orderBy(desc(tripDocuments.createdAt));

    return NextResponse.json({ documents: docs });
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
    const { trip } = await requireTripAccess(tripId, session.user.id, "member");

    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      throw new AppError("File is required", 400);
    }

    const title = String(formData.get("title") || file.name).trim();
    const category = String(formData.get("category") || "other");
    const description = String(formData.get("description") || "").trim();

    const buffer = Buffer.from(await file.arrayBuffer());
    const mimeType = validateUploadedFile(file.name, buffer);

    const fileKey = await storeTripFile({
      tripId,
      fileName: file.name,
      buffer,
      mimeType,
    });

    const [created] = await db
      .insert(tripDocuments)
      .values({
        tripId,
        uploadedById: session.user.id,
        title,
        description: description || null,
        category,
        fileName: file.name,
        fileKey,
        mimeType,
        fileSize: buffer.length,
      })
      .returning();

    await logTripActivity({
      tripId,
      actorId: session.user.id,
      actionType: "document_uploaded",
      entityType: "document",
      entityId: created.id,
      summary: `uploaded document "${created.title}"`,
    });

    await notifyTripMembers({
      tripId,
      excludeUserId: session.user.id,
      type: "document_uploaded",
      title: `New document in ${trip.name}`,
      body: `${session.user.name} uploaded "${created.title}"`,
      linkUrl: `/dashboard/trips/${tripId}/documents`,
      idempotencyPrefix: `doc:${created.id}`,
    });

    return NextResponse.json({ document: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
