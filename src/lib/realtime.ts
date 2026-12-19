import Pusher from "pusher";
import { isPusherConfigured } from "@/lib/env";

let pusherServer: Pusher | null = null;

export function getPusherServer(): Pusher | null {
  if (!isPusherConfigured()) return null;
  if (!pusherServer) {
    pusherServer = new Pusher({
      appId: process.env.PUSHER_APP_ID!,
      key: process.env.PUSHER_KEY!,
      secret: process.env.PUSHER_SECRET!,
      cluster: process.env.PUSHER_CLUSTER!,
      useTLS: true,
    });
  }
  return pusherServer;
}

export function getTripChannelName(tripId: string): string {
  return `private-trip-${tripId}`;
}

export async function publishTripEvent(
  tripId: string,
  event: string,
  payload: unknown
) {
  const client = getPusherServer();
  if (!client) return;
  try {
    await client.trigger(getTripChannelName(tripId), event, payload);
  } catch (err) {
    console.error("[Realtime] Pusher trigger failed:", err);
  }
}
