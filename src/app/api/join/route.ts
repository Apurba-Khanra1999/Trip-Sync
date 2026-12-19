import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { tripInvitations, trips } from "@/db/schema";
import { requireSession } from "@/lib/session";
import { handleApiError, NotFoundError } from "@/lib/api-error";
import {
  hashInvitationToken,
  joinTripWithCodeOrToken,
} from "@/services/trips.service";

const joinSchema = z.object({
  code: z.string().min(4, "Enter a valid invitation code"),
});

export async function GET(req: NextRequest) {
  try {
    const code = req.nextUrl.searchParams.get("code") || "";
    if (!code.trim()) {
      throw new NotFoundError("Invitation code is required");
    }

    const tokenHash = hashInvitationToken(code.trim().toUpperCase());
    const invitation = await db.query.tripInvitations.findFirst({
      where: eq(tripInvitations.tokenHash, tokenHash),
    });

    if (!invitation || invitation.revokedAt) {
      throw new NotFoundError("Invalid or revoked invitation");
    }

    const trip = await db.query.trips.findFirst({
      where: eq(trips.id, invitation.tripId),
    });
    if (!trip) throw new NotFoundError("Trip not found");

    return NextResponse.json({
      trip: {
        id: trip.id,
        name: trip.name,
        primaryDestination: trip.primaryDestination,
        startDate: trip.startDate,
        endDate: trip.endDate,
        coverImage: trip.coverImage,
      },
      requiresApproval: invitation.requiresApproval,
      expired: Boolean(invitation.expiresAt && invitation.expiresAt < new Date()),
      exhausted: Boolean(
        invitation.maxUses !== null &&
          invitation.usesCount >= invitation.maxUses
      ),
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireSession();
    const body = await req.json();
    const { code } = joinSchema.parse(body);

    const result = await joinTripWithCodeOrToken({
      codeOrToken: code,
      userId: session.user.id,
      userName: session.user.name,
    });

    return NextResponse.json({
      status: result.status,
      tripId: result.trip.id,
      tripName: result.trip.name,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
