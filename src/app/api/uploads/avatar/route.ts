import { NextRequest, NextResponse } from "next/server";
import { requireSession } from "@/lib/session";
import { AppError, handleApiError } from "@/lib/api-error";
import {
  getTripFileDownload,
  storeTripFile,
  validateUploadedFile,
} from "@/lib/storage";

const ALLOWED_IMAGE_MIMES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
]);

export async function POST(req: NextRequest) {
  try {
    const session = await requireSession();
    const formData = await req.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      throw new AppError("Image file is required", 400);
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const mimeType = validateUploadedFile(file.name, buffer);

    if (!ALLOWED_IMAGE_MIMES.has(mimeType)) {
      throw new AppError(
        "Profile picture must be a PNG, JPG, or WEBP file",
        400
      );
    }

    const key = await storeTripFile({
      tripId: `avatars-${session.user.id}`,
      fileName: file.name,
      buffer,
      mimeType,
    });

    const url = `/api/uploads/avatar?key=${encodeURIComponent(key)}`;
    return NextResponse.json({ url, key }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function GET(req: NextRequest) {
  try {
    await requireSession();
    const key = req.nextUrl.searchParams.get("key") || "";
    if (!key.startsWith("trips/avatars-")) {
      throw new AppError("Invalid avatar key", 400);
    }

    const result = await getTripFileDownload(key);
    if (result.type === "redirect") {
      return NextResponse.redirect(result.url);
    }

    const ext = key.split(".").pop()?.toLowerCase();
    const contentType =
      ext === "png"
        ? "image/png"
        : ext === "webp"
          ? "image/webp"
          : "image/jpeg";

    return new NextResponse(new Uint8Array(result.buffer), {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "private, max-age=86400",
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
