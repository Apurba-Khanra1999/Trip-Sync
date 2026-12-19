import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { tripDocuments } from "@/db/schema";
import { requireSession, requireTripAccess } from "@/lib/session";
import { handleApiError, NotFoundError } from "@/lib/api-error";
import { getTripFileDownload } from "@/lib/storage";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ tripId: string; docId: string }> }
) {
  try {
    const session = await requireSession();
    const { tripId, docId } = await context.params;
    await requireTripAccess(tripId, session.user.id, "member");

    const doc = await db.query.tripDocuments.findFirst({
      where: and(
        eq(tripDocuments.id, docId),
        eq(tripDocuments.tripId, tripId)
      ),
    });
    if (!doc) throw new NotFoundError("Document not found");

    const download = await getTripFileDownload(doc.fileKey);
    if (download.type === "redirect") {
      return NextResponse.redirect(download.url);
    }

    return new NextResponse(new Uint8Array(download.buffer), {
      headers: {
        "Content-Type": doc.mimeType,
        "Content-Disposition": `attachment; filename="${doc.fileName}"`,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
