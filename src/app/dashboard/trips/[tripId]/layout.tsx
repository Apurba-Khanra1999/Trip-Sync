import { notFound } from "next/navigation";
import { requirePageSession, requireTripAccess } from "@/lib/session";
import { TripNav } from "@/components/trips/trip-nav";

export default async function TripLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ tripId: string }>;
}) {
  const session = await requirePageSession("/login");
  const { tripId } = await params;

  try {
    await requireTripAccess(tripId, session.user.id, "member");
  } catch {
    notFound();
  }

  return (
    <div>
      <TripNav tripId={tripId} />
      {children}
    </div>
  );
}
