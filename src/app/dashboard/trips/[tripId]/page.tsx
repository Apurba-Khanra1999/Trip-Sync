"use client";

import { use } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  Calendar,
  CalendarDays,
  MapPin,
  MessageSquare,
  Receipt,
  Users,
  Wallet,
} from "lucide-react";
import { formatMoney } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/common/status-badge";
import { UserAvatar } from "@/components/common/user-avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { TripCalendar } from "@/components/trips/trip-calendar";

export default function TripOverviewPage({
  params,
}: {
  params: Promise<{ tripId: string }>;
}) {
  const { tripId } = use(params);

  const { data, isLoading } = useQuery({
    queryKey: ["trip-detail", tripId],
    queryFn: async () => {
      const res = await fetch(`/api/trips/${tripId}`);
      if (!res.ok) throw new Error("Failed to load trip");
      return res.json();
    },
  });

  const { data: itineraryData } = useQuery({
    queryKey: ["itinerary", tripId],
    queryFn: async () => {
      const res = await fetch(`/api/trips/${tripId}/itinerary`);
      if (!res.ok) return { days: [], items: [] };
      return res.json();
    },
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-52 w-full" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
        </div>
      </div>
    );
  }

  const trip = data?.trip;
  const members = data?.members ?? [];
  const destinations = data?.destinations ?? [];

  if (!trip) return null;

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-border bg-surface">
        <div className="relative h-48 sm:h-60 w-full bg-surface-muted">
          {trip.coverImage && (
            <img
              src={trip.coverImage}
              alt={trip.name}
              className="h-full w-full object-cover"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent" />
          <div className="absolute top-4 right-4 flex items-center gap-2">
            <StatusBadge status={trip.computedStatus} />
            <StatusBadge status={data.myRole} />
          </div>
          <div className="absolute bottom-4 left-4 right-4 text-white">
            <h1 className="text-2xl sm:text-3xl font-bold">{trip.name}</h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm text-white/90">
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-4 w-4" />
                {trip.primaryDestination}
              </span>
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-4 w-4" />
                {new Date(trip.startDate).toLocaleDateString()} –{" "}
                {new Date(trip.endDate).toLocaleDateString()}
              </span>
              <span className="inline-flex items-center gap-1">
                <Users className="h-4 w-4" />
                {members.length} members
              </span>
            </div>
          </div>
        </div>
        {trip.description && (
          <div className="p-4 sm:p-5 text-sm text-muted-foreground border-t border-border">
            {trip.description}
          </div>
        )}
      </div>

      {/* Quick Navigation Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Link href={`/dashboard/trips/${tripId}/itinerary`} className="group">
          <Card interactive className="h-full">
            <CardContent className="p-4 flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                <CalendarDays className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-semibold">Itinerary</p>
                <p className="text-xs text-muted-foreground">Day-wise plan</p>
              </div>
            </CardContent>
          </Card>
        </Link>
        <Link href={`/dashboard/trips/${tripId}/expenses`} className="group">
          <Card interactive className="h-full">
            <CardContent className="p-4 flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-success/15 text-success flex items-center justify-center shrink-0">
                <Receipt className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-semibold">Expenses</p>
                <p className="text-xs text-muted-foreground">Add & split bills</p>
              </div>
            </CardContent>
          </Card>
        </Link>
        <Link href={`/dashboard/trips/${tripId}/balances`} className="group">
          <Card interactive className="h-full">
            <CardContent className="p-4 flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-warning/15 text-warning flex items-center justify-center shrink-0">
                <Wallet className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-semibold">Balances</p>
                <p className="text-xs text-muted-foreground">Settle debts</p>
              </div>
            </CardContent>
          </Card>
        </Link>
        <Link href={`/dashboard/trips/${tripId}/chat`} className="group">
          <Card interactive className="h-full">
            <CardContent className="p-4 flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                <MessageSquare className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-semibold">Group Chat</p>
                <p className="text-xs text-muted-foreground">Live messages</p>
              </div>
            </CardContent>
          </Card>
        </Link>
      </div>

      {/* Trip Calendar */}
      <TripCalendar
        tripId={tripId}
        startDate={trip.startDate}
        endDate={trip.endDate}
        days={itineraryData?.days ?? []}
        items={itineraryData?.items ?? []}
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Budget & Destinations */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Trip Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              <div>
                <p className="text-xs text-muted-foreground">Estimated Budget</p>
                <p className="font-semibold mt-0.5">
                  {formatMoney(trip.estimatedBudgetMinor, trip.currency)}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Currency</p>
                <p className="font-semibold mt-0.5">{trip.currency}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Timezone</p>
                <p className="font-semibold mt-0.5">{trip.timezone}</p>
              </div>
            </div>

            {destinations.length > 0 && (
              <div>
                <p className="text-xs text-muted-foreground mb-2">
                  Destinations
                </p>
                <div className="flex flex-wrap gap-2">
                  {destinations.map((d: { id: string; name: string }) => (
                    <span
                      key={d.id}
                      className="inline-flex items-center gap-1 rounded-full bg-surface-muted px-3 py-1 text-xs font-medium"
                    >
                      <MapPin className="h-3 w-3 text-primary" />
                      {d.name}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Members Preview */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Travel Crew ({members.length})</CardTitle>
            <Link href={`/dashboard/trips/${tripId}/members`}>
              <Button variant="ghost" size="sm">
                Manage
              </Button>
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {members.slice(0, 6).map(
              (m: {
                userId: string;
                name: string;
                image: string | null;
                role: string;
              }) => (
                <div
                  key={m.userId}
                  className="flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <UserAvatar name={m.name} image={m.image} size="sm" />
                    <span className="text-sm font-medium truncate">
                      {m.name}
                    </span>
                  </div>
                  <StatusBadge status={m.role} />
                </div>
              )
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
