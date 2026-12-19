import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { user, userProfiles } from "@/db/schema";
import { ensureUserProfile, requireSession } from "@/lib/session";
import { handleApiError, ConflictError } from "@/lib/api-error";

const uploadedOrUrlImageSchema = z
  .string()
  .refine(
    (val) =>
      val === "" ||
      val.startsWith("/api/uploads/avatar") ||
      val.startsWith("/api/uploads/cover") ||
      /^https?:\/\/.+/.test(val),
    "Image must be a valid URL or uploaded image"
  );

const updateProfileSchema = z.object({
  name: z.string().min(2).max(80).optional(),
  image: uploadedOrUrlImageSchema.nullable().optional(),
  coverImage: uploadedOrUrlImageSchema.nullable().optional(),
  username: z
    .string()
    .min(3)
    .max(30)
    .regex(/^[a-z0-9_]+$/, "Username must be lowercase alphanumeric or _")
    .optional(),
  phone: z.string().max(30).nullable().optional(),
  bio: z.string().max(400).nullable().optional(),
  preferredCurrency: z.string().min(3).max(5).optional(),
  preferredTimezone: z.string().min(2).max(60).optional(),
});

export async function GET() {
  try {
    const session = await requireSession();
    const profile = await ensureUserProfile(session.user.id, session.user.name);
    return NextResponse.json({
      user: session.user,
      profile,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireSession();
    const body = await req.json();
    const data = updateProfileSchema.parse(body);

    await ensureUserProfile(session.user.id, session.user.name);

    if (data.username) {
      const existing = await db.query.userProfiles.findFirst({
        where: eq(userProfiles.username, data.username),
      });
      if (existing && existing.userId !== session.user.id) {
        throw new ConflictError("Username is already taken");
      }
    }

    if (data.name !== undefined || data.image !== undefined) {
      await db
        .update(user)
        .set({
          ...(data.name !== undefined ? { name: data.name } : {}),
          ...(data.image !== undefined
            ? { image: data.image || null }
            : {}),
        })
        .where(eq(user.id, session.user.id));
    }

    const [updatedProfile] = await db
      .update(userProfiles)
      .set({
        ...(data.username !== undefined ? { username: data.username } : {}),
        ...(data.coverImage !== undefined
          ? { coverImage: data.coverImage || null }
          : {}),
        ...(data.phone !== undefined ? { phone: data.phone || null } : {}),
        ...(data.bio !== undefined ? { bio: data.bio || null } : {}),
        ...(data.preferredCurrency !== undefined
          ? { preferredCurrency: data.preferredCurrency }
          : {}),
        ...(data.preferredTimezone !== undefined
          ? { preferredTimezone: data.preferredTimezone }
          : {}),
      })
      .where(eq(userProfiles.userId, session.user.id))
      .returning();

    const updatedUser = await db.query.user.findFirst({
      where: eq(user.id, session.user.id),
    });

    return NextResponse.json({
      user: updatedUser,
      profile: updatedProfile,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
