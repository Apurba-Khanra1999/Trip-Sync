import Link from "next/link";
import { ArrowUpRight, Calendar, Clock, MapPin, Users } from "lucide-react";
import { formatMoney } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { StatusBadge } from "@/components/common/status-badge";
import { UserAvatar } from "@/components/common/user-avatar";

export interface TripCardData {
  id: string;
  name: string;
  primaryDestination: string;
  coverImage: string | null;
  startDate: string;
  endDate: string;
  computedStatus: string;
  currency: string;
  estimatedBudgetMinor: number;
  totalExpensesMinor: number;
  memberCount: number;
  myNetBalanceMinor?: number;
  members: Array<{
    userId: string;
    name: string;
    image: string | null;
  }>;
}

export function TripCard({ trip }: { trip: TripCardData }) {
  const budgetPct =
    trip.estimatedBudgetMinor > 0
      ? Math.round((trip.totalExpensesMinor / trip.estimatedBudgetMinor) * 100)
      : 0;

  const daysCount = Math.max(
    1,
    Math.round(
      (new Date(trip.endDate).getTime() - new Date(trip.startDate).getTime()) /
        86_400_000
    ) + 1
  );

  const netMinor = trip.myNetBalanceMinor ?? 0;

  return (
    <Link href={`/dashboard/trips/${trip.id}`} className="group block">
      <Card className="overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_18px_40px_-14px_rgba(15,23,42,0.16)] h-full flex flex-col">
        <div className="relative h-48 w-full overflow-hidden bg-surface-muted">
          {trip.coverImage ? (
            <img
              src={trip.coverImage}
              alt={trip.name}
              className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
            />
          ) : (
            <div className="h-full w-full bg-gradient-to-br from-primary/25 via-indigo-400/15 to-violet-500/15" />
          )}

          {/* Top Floating Glass Pills */}
          <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-black/45 backdrop-blur-md px-2.5 py-1 text-[11px] font-medium text-white">
              <Clock className="h-3 w-3" />
              {daysCount} {daysCount === 1 ? "day" : "days"}
            </span>
            <div className="rounded-full bg-white/90 backdrop-blur-md p-0.5 shadow-xs">
              <StatusBadge status={trip.computedStatus} />
            </div>
          </div>

          {/* Bottom Scrim Title & Destination */}
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent p-4 pt-10">
            <h3 className="text-lg font-semibold text-white truncate tracking-tight">
              {trip.name}
            </h3>
            <div className="flex items-center justify-between gap-2 mt-0.5">
              <p className="flex items-center gap-1 text-xs text-white/85 truncate">
                <MapPin className="h-3.5 w-3.5 shrink-0" />
                {trip.primaryDestination}
              </p>
              {netMinor !== 0 && (
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold backdrop-blur-md tabular-nums ${
                    netMinor > 0
                      ? "bg-success/90 text-white"
                      : "bg-danger/90 text-white"
                  }`}
                >
                  {netMinor > 0 ? "+" : ""}
                  {formatMoney(netMinor, trip.currency)}
                </span>
              )}
            </div>
          </div>
        </div>

        <CardContent className="p-4 sm:p-5 flex-1 flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Calendar className="h-3.5 w-3.5 text-primary/80" />
              {new Date(trip.startDate).toLocaleDateString(undefined, {
                month: "short",
                day: "numeric",
              })}{" "}
              –{" "}
              {new Date(trip.endDate).toLocaleDateString(undefined, {
                month: "short",
                day: "numeric",
                year: "numeric",
              })}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-surface-muted px-2 py-0.5 text-[11px] font-medium text-foreground">
              <Users className="h-3 w-3 text-primary" />
              {trip.memberCount}
            </span>
          </div>

          {/* Budget Progress */}
          <div className="rounded-2xl bg-surface-muted/60 p-3 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground font-medium">
                {trip.estimatedBudgetMinor > 0 ? "Budget Used" : "Total Spent"}
              </span>
              <span className="font-semibold text-foreground tabular-nums">
                {formatMoney(trip.totalExpensesMinor, trip.currency)}
                {trip.estimatedBudgetMinor > 0 && (
                  <span className="font-normal text-muted-foreground">
                    {" "}
                    / {formatMoney(trip.estimatedBudgetMinor, trip.currency)}
                  </span>
                )}
              </span>
            </div>
            {trip.estimatedBudgetMinor > 0 && (
              <div className="flex items-center gap-2">
                <Progress
                  value={budgetPct}
                  className="h-1.5 flex-1"
                  indicatorClassName={
                    budgetPct > 100
                      ? "bg-danger"
                      : budgetPct > 80
                        ? "bg-warning"
                        : "bg-primary"
                  }
                />
                <span className="text-[11px] font-semibold tabular-nums text-muted-foreground">
                  {budgetPct}%
                </span>
              </div>
            )}
          </div>

          {/* Footer Avatars & Action */}
          <div className="flex items-center justify-between pt-0.5">
            <div className="flex -space-x-2">
              {trip.members.slice(0, 4).map((m) => (
                <UserAvatar
                  key={m.userId}
                  name={m.name}
                  image={m.image}
                  size="xs"
                  className="ring-2 ring-surface"
                />
              ))}
              {trip.memberCount > 4 && (
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-surface-muted text-[10px] font-medium ring-2 ring-surface">
                  +{trip.memberCount - 4}
                </span>
              )}
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary group-hover:bg-primary group-hover:text-white transition-colors">
              Explore
              <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </span>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
