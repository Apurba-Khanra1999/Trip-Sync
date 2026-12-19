import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { notificationPreferences } from "@/db/schema";
import { requireSession } from "@/lib/session";
import { handleApiError } from "@/lib/api-error";

const prefsSchema = z.object({
  emailInvitations: z.boolean().optional(),
  emailExpenses: z.boolean().optional(),
  emailSettlements: z.boolean().optional(),
  inAppMessages: z.boolean().optional(),
  inAppItinerary: z.boolean().optional(),
  pushEnabled: z.boolean().optional(),
});

export async function GET() {
  try {
    const session = await requireSession();
    let prefs = await db.query.notificationPreferences.findFirst({
      where: eq(notificationPreferences.userId, session.user.id),
    });

    if (!prefs) {
      [prefs] = await db
        .insert(notificationPreferences)
        .values({ userId: session.user.id })
        .returning();
    }

    return NextResponse.json({ preferences: prefs });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireSession();
    const body = await req.json();
    const data = prefsSchema.parse(body);

    const [updated] = await db
      .insert(notificationPreferences)
      .values({ userId: session.user.id, ...data })
      .onConflictDoUpdate({
        target: notificationPreferences.userId,
        set: data,
      })
      .returning();

    return NextResponse.json({ preferences: updated });
  } catch (error) {
    return handleApiError(error);
  }
}
