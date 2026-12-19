import { NextRequest, NextResponse } from "next/server";
import { requireSession, requireTripAccess } from "@/lib/session";
import { getPusherServer } from "@/lib/realtime";
import { handleApiError, AppError } from "@/lib/api-error";

export async function POST(req: NextRequest) {
  try {
    const session = await requireSession();
    const form = await req.formData();
    const socketId = String(form.get("socket_id") || "");
    const channelName = String(form.get("channel_name") || "");

    if (!socketId || !channelName) {
      throw new AppError("Invalid Pusher auth request", 400);
    }

    if (channelName.startsWith("private-user-")) {
      const targetUserId = channelName.replace("private-user-", "");
      if (targetUserId !== session.user.id) {
        throw new AppError("Unauthorized channel", 403);
      }
    } else if (channelName.startsWith("private-trip-")) {
      const tripId = channelName.replace("private-trip-", "");
      await requireTripAccess(tripId, session.user.id, "member");
    } else {
      throw new AppError("Invalid Pusher auth request", 400);
    }

    const pusher = getPusherServer();
    if (!pusher) {
      throw new AppError("Real-time service is not configured", 503);
    }

    const authResponse = pusher.authorizeChannel(socketId, channelName, {
      user_id: session.user.id,
      user_info: { name: session.user.name },
    });

    return NextResponse.json(authResponse);
  } catch (error) {
    return handleApiError(error);
  }
}
