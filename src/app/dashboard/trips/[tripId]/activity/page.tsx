"use client";

import { use } from "react";
import { useQuery } from "@tanstack/react-query";
import { Activity } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { UserAvatar } from "@/components/common/user-avatar";
import { EmptyState } from "@/components/common/empty-state";
import { Skeleton } from "@/components/ui/skeleton";

export default function ActivityPage({
  params,
}: {
  params: Promise<{ tripId: string }>;
}) {
  const { tripId } = use(params);

  const { data, isLoading } = useQuery({
    queryKey: ["trip-activity", tripId],
    queryFn: async () => {
      const res = await fetch(`/api/trips/${tripId}/activity`);
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
  });

  if (isLoading) return <Skeleton className="h-80 w-full" />;

  const activities = data?.activities ?? [];

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Activity Feed</h1>
        <p className="text-sm text-muted-foreground">
          Chronological history of trip updates, expenses, and settlements.
        </p>
      </div>

      {activities.length === 0 ? (
        <EmptyState
          icon={Activity}
          title="No activity yet"
          description="Trip actions will appear here as your crew collaborates."
        />
      ) : (
        <Card>
          <CardContent className="p-4 divide-y divide-border">
            {activities.map(
              (act: {
                id: string;
                actorName: string;
                actorImage: string | null;
                summary: string;
                createdAt: string;
              }) => (
                <div key={act.id} className="flex items-start gap-3 py-3.5 first:pt-1 last:pb-1">
                  <UserAvatar
                    name={act.actorName}
                    image={act.actorImage}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <p className="text-sm">
                      <span className="font-semibold">{act.actorName}</span>{" "}
                      {act.summary}
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {new Date(act.createdAt).toLocaleString()}
                    </p>
                  </div>
                </div>
              )
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
