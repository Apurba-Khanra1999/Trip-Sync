"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowUpRight,
  BarChart3,
  Calendar,
  Compass,
  MapPin,
  PieChart as PieChartIcon,
  Plus,
  Receipt,
  Search,
  Ticket,
  TrendingUp,
  Wallet,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useSession } from "@/lib/auth-client";
import { formatMoney, toMajorUnits } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { TripCard, type TripCardData } from "@/components/trips/trip-card";
import { EmptyState } from "@/components/common/empty-state";
import {
  ChartInsightPill,
  ChartTooltip,
} from "@/components/charts/chart-tooltip";
import { DashboardSkeleton } from "@/components/common/loading-skeleton";

interface DashboardResponse {
  trips: Array<
    TripCardData & {
      isCreator: boolean;
      myRole: string;
      myNetBalanceMinor: number;
    }
  >;
  stats: {
    totalTrips: number;
    upcomingTrips: number;
    ongoingTrips: number;
    totalPersonalExpensesMinor: number;
    outstandingBalanceMinor: number;
  };
}

const STATUS_COLORS: Record<string, string> = {
  ongoing: "#16A34A",
  upcoming: "#4F46E5",
  planning: "#6366F1",
  completed: "#64748B",
  archived: "#94A3B8",
};

export default function DashboardPage() {
  const { data: session } = useSession();
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState<
    "all" | "ongoing" | "upcoming" | "past" | "created" | "joined"
  >("all");
  const [sortBy, setSortBy] = useState<"date" | "name" | "budget">("date");

  const { data, isLoading } = useQuery<DashboardResponse>({
    queryKey: ["dashboard-trips"],
    queryFn: async () => {
      const res = await fetch("/api/trips");
      if (!res.ok) throw new Error("Failed to load trips");
      return res.json();
    },
  });

  const filteredTrips = useMemo(() => {
    const list = data?.trips ?? [];
    return list
      .filter((t) => {
        const matchesSearch =
          !search.trim() ||
          t.name.toLowerCase().includes(search.toLowerCase()) ||
          t.primaryDestination.toLowerCase().includes(search.toLowerCase());
        if (!matchesSearch) return false;

        if (tab === "ongoing") return t.computedStatus === "ongoing";
        if (tab === "upcoming")
          return (
            t.computedStatus === "upcoming" || t.computedStatus === "planning"
          );
        if (tab === "past")
          return (
            t.computedStatus === "completed" || t.computedStatus === "archived"
          );
        if (tab === "created") return t.isCreator;
        if (tab === "joined") return !t.isCreator;
        return true;
      })
      .sort((a, b) => {
        if (sortBy === "name") return a.name.localeCompare(b.name);
        if (sortBy === "budget")
          return b.estimatedBudgetMinor - a.estimatedBudgetMinor;
        return (
          new Date(b.startDate).getTime() - new Date(a.startDate).getTime()
        );
      });
  }, [data?.trips, search, tab, sortBy]);

  const spendVsBudgetData = useMemo(() => {
    return (data?.trips ?? []).slice(0, 6).map((t) => ({
      name: t.name.length > 12 ? t.name.slice(0, 12) + "…" : t.name,
      fullName: t.name,
      currency: t.currency,
      spent: toMajorUnits(t.totalExpensesMinor, t.currency),
      budget: toMajorUnits(t.estimatedBudgetMinor, t.currency),
    }));
  }, [data?.trips]);

  const portfolioTotals = useMemo(() => {
    const totalBudget = spendVsBudgetData.reduce((s, d) => s + d.budget, 0);
    const totalSpent = spendVsBudgetData.reduce((s, d) => s + d.spent, 0);
    const utilizationPct =
      totalBudget > 0 ? Math.round((totalSpent / totalBudget) * 100) : 0;
    return { totalBudget, totalSpent, utilizationPct };
  }, [spendVsBudgetData]);

  const statusData = useMemo(() => {
    const counts = new Map<string, number>();
    for (const t of data?.trips ?? []) {
      counts.set(t.computedStatus, (counts.get(t.computedStatus) ?? 0) + 1);
    }
    return Array.from(counts.entries()).map(([status, value]) => ({
      name: status.charAt(0).toUpperCase() + status.slice(1),
      status,
      value,
    }));
  }, [data?.trips]);

  const firstTripId = data?.trips?.[0]?.id;
  const stats = data?.stats;
  const todayLabel = new Date().toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  if (isLoading) {
    return <DashboardSkeleton />;
  }

  const netBalance = stats?.outstandingBalanceMinor ?? 0;

  return (
    <div className="space-y-6">
      {/* Compact Header Strip */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">
            {todayLabel}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            Welcome back, {session?.user?.name?.split(" ")[0] || "Traveler"}
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/dashboard/trips/create">
            <Button size="sm">
              <Plus className="h-4 w-4" />
              New Trip
            </Button>
          </Link>
          <Link href="/dashboard/join-trip">
            <Button variant="outline" size="sm">
              <Ticket className="h-4 w-4" />
              Join with Code
            </Button>
          </Link>
        </div>
      </div>

      {/* Modern Bento Quick Actions */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Link href="/dashboard/trips/create" className="group block">
          <Card interactive className="relative overflow-hidden h-full bg-gradient-to-br from-indigo-50/80 via-white to-white">
            <CardContent className="p-4 sm:p-5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-11 w-11 rounded-2xl bg-primary text-white flex items-center justify-center shrink-0 shadow-[0_6px_16px_rgba(79,70,229,0.28)]">
                  <Plus className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold truncate">New Trip</p>
                  <p className="text-[11px] text-muted-foreground truncate">
                    Plan a getaway
                  </p>
                </div>
              </div>
              <ArrowUpRight className="h-4 w-4 text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0" />
            </CardContent>
          </Card>
        </Link>

        <Link href="/dashboard/join-trip" className="group block">
          <Card interactive className="relative overflow-hidden h-full bg-gradient-to-br from-sky-50/80 via-white to-white">
            <CardContent className="p-4 sm:p-5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-11 w-11 rounded-2xl bg-sky-500 text-white flex items-center justify-center shrink-0 shadow-[0_6px_16px_rgba(14,165,233,0.25)]">
                  <Ticket className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold truncate">Join Trip</p>
                  <p className="text-[11px] text-muted-foreground truncate">
                    Enter invite code
                  </p>
                </div>
              </div>
              <ArrowUpRight className="h-4 w-4 text-muted-foreground group-hover:text-sky-600 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0" />
            </CardContent>
          </Card>
        </Link>

        <Link
          href={
            firstTripId
              ? `/dashboard/trips/${firstTripId}/expenses`
              : "/dashboard/trips"
          }
          className="group block"
        >
          <Card interactive className="relative overflow-hidden h-full bg-gradient-to-br from-emerald-50/80 via-white to-white">
            <CardContent className="p-4 sm:p-5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-11 w-11 rounded-2xl bg-success text-white flex items-center justify-center shrink-0 shadow-[0_6px_16px_rgba(22,163,74,0.25)]">
                  <Receipt className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold truncate">Expenses</p>
                  <p className="text-[11px] text-muted-foreground truncate">
                    Split & track bills
                  </p>
                </div>
              </div>
              <ArrowUpRight className="h-4 w-4 text-muted-foreground group-hover:text-success group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0" />
            </CardContent>
          </Card>
        </Link>

        <Link
          href={
            firstTripId
              ? `/dashboard/trips/${firstTripId}/balances`
              : "/dashboard/trips"
          }
          className="group block"
        >
          <Card interactive className="relative overflow-hidden h-full bg-gradient-to-br from-amber-50/80 via-white to-white">
            <CardContent className="p-4 sm:p-5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-11 w-11 rounded-2xl bg-warning text-white flex items-center justify-center shrink-0 shadow-[0_6px_16px_rgba(245,158,11,0.25)]">
                  <Wallet className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold truncate">Settlements</p>
                  <p className="text-[11px] text-muted-foreground truncate">
                    Clear group dues
                  </p>
                </div>
              </div>
              <ArrowUpRight className="h-4 w-4 text-muted-foreground group-hover:text-warning group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0" />
            </CardContent>
          </Card>
        </Link>
      </div>

      {/* Modern Bento KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
        <Card
          interactive
          onClick={() => setTab("all")}
          className={
            tab === "all" ? "ring-1 ring-primary/25 border-primary/30" : ""
          }
        >
          <CardContent className="p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Total Trips
              </span>
              <div className="h-8 w-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                <Compass className="h-4 w-4" />
              </div>
            </div>
            <div>
              <p className="text-2xl sm:text-3xl font-bold tabular-nums tracking-tight">
                {stats?.totalTrips ?? 0}
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                Show all journeys
              </p>
            </div>
          </CardContent>
        </Card>

        <Card
          interactive
          onClick={() => setTab(tab === "upcoming" ? "all" : "upcoming")}
          className={
            tab === "upcoming" ? "ring-1 ring-primary/25 border-primary/30" : ""
          }
        >
          <CardContent className="p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Upcoming
              </span>
              <div className="h-8 w-8 rounded-xl bg-indigo-500/10 text-indigo-600 flex items-center justify-center">
                <Calendar className="h-4 w-4" />
              </div>
            </div>
            <div>
              <p className="text-2xl sm:text-3xl font-bold tabular-nums tracking-tight">
                {stats?.upcomingTrips ?? 0}
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                Filter upcoming
              </p>
            </div>
          </CardContent>
        </Card>

        <Card
          interactive
          onClick={() => setTab(tab === "ongoing" ? "all" : "ongoing")}
          className={
            tab === "ongoing" ? "ring-1 ring-success/40 border-success/40" : ""
          }
        >
          <CardContent className="p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Ongoing
              </span>
              <div className="h-8 w-8 rounded-xl bg-success/12 text-success flex items-center justify-center">
                <MapPin className="h-4 w-4" />
              </div>
            </div>
            <div>
              <p className="text-2xl sm:text-3xl font-bold tabular-nums tracking-tight">
                {stats?.ongoingTrips ?? 0}
              </p>
              <p className="text-[11px] text-success font-medium mt-0.5">
                Active right now
              </p>
            </div>
          </CardContent>
        </Card>

        <Link
          href={
            firstTripId
              ? `/dashboard/trips/${firstTripId}/expenses`
              : "/dashboard/trips"
          }
          className="block"
        >
          <Card interactive className="h-full">
            <CardContent className="p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  My Share
                </span>
                <div className="h-8 w-8 rounded-xl bg-violet-500/10 text-violet-600 flex items-center justify-center">
                  <TrendingUp className="h-4 w-4" />
                </div>
              </div>
              <div>
                <p className="text-xl sm:text-2xl font-bold truncate tabular-nums tracking-tight">
                  {formatMoney(stats?.totalPersonalExpensesMinor ?? 0, "INR")}
                </p>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  View expenses →
                </p>
              </div>
            </CardContent>
          </Card>
        </Link>

        <Link
          href={
            firstTripId
              ? `/dashboard/trips/${firstTripId}/balances`
              : "/dashboard/trips"
          }
          className="col-span-2 lg:col-span-1 block"
        >
          <Card
            interactive
            className={`h-full ${
              netBalance > 0
                ? "bg-gradient-to-br from-emerald-50/70 via-white to-white"
                : netBalance < 0
                  ? "bg-gradient-to-br from-rose-50/70 via-white to-white"
                  : ""
            }`}
          >
          <CardContent className="p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Net Balance
              </span>
              <div
                className={`h-8 w-8 rounded-xl flex items-center justify-center ${
                  netBalance > 0
                    ? "bg-success/15 text-success"
                    : netBalance < 0
                      ? "bg-danger/15 text-danger"
                      : "bg-surface-muted text-muted-foreground"
                }`}
              >
                <Wallet className="h-4 w-4" />
              </div>
            </div>
            <div>
              <p
                className={`text-xl sm:text-2xl font-bold truncate tabular-nums tracking-tight ${
                  netBalance > 0
                    ? "text-success"
                    : netBalance < 0
                      ? "text-danger"
                      : "text-foreground"
                }`}
              >
                {formatMoney(netBalance, "INR")}
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                {netBalance > 0
                  ? "Owed to you · Settle →"
                  : netBalance < 0
                    ? "You owe · Settle →"
                    : "All settled"}
              </p>
            </div>
          </CardContent>
        </Card>
        </Link>
      </div>

      {/* Interactive Visual Insights */}
      {(data?.trips ?? []).length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Card className="lg:col-span-2">
            <CardHeader className="pb-2">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <BarChart3 className="h-4 w-4 text-primary" />
                    Budget vs. Actual Spend
                  </CardTitle>
                  <CardDescription>
                    Compare planned budgets against recorded trip expenses
                  </CardDescription>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <ChartInsightPill
                    label="Utilization"
                    value={`${portfolioTotals.utilizationPct}%`}
                    tone={
                      portfolioTotals.utilizationPct > 100
                        ? "danger"
                        : portfolioTotals.utilizationPct > 80
                          ? "warning"
                          : "primary"
                    }
                  />
                  <span className="inline-flex items-center gap-2 rounded-full bg-surface-muted px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2 w-2 rounded-full bg-slate-300" />
                      Budget
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2 w-2 rounded-full bg-primary" />
                      Spent
                    </span>
                  </span>
                </div>
              </div>
            </CardHeader>
            <CardContent className="h-64 pt-2">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={spendVsBudgetData} barGap={6}>
                  <defs>
                    <linearGradient id="dashBudgetGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#CBD5E1" stopOpacity={0.9} />
                      <stop offset="100%" stopColor="#E2E8F0" stopOpacity={0.6} />
                    </linearGradient>
                    <linearGradient id="dashSpentGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#4F46E5" stopOpacity={1} />
                      <stop offset="100%" stopColor="#818CF8" stopOpacity={0.85} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="#E5E7EB"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="name"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis fontSize={11} tickLine={false} axisLine={false} />
                  <Tooltip
                    cursor={{ fill: "rgba(79,70,229,0.05)" }}
                    content={
                      <ChartTooltip
                        valueFormatter={(val, item) => {
                          const cur =
                            typeof item.payload?.currency === "string"
                              ? item.payload.currency
                              : "INR";
                          return `${cur} ${val.toLocaleString()}`;
                        }}
                        footerRenderer={(items) => {
                          const b = Number(
                            items.find((i) => i.dataKey === "budget")?.value ?? 0
                          );
                          const s = Number(
                            items.find((i) => i.dataKey === "spent")?.value ?? 0
                          );
                          if (b <= 0) return null;
                          const pct = Math.round((s / b) * 100);
                          return (
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="text-muted-foreground">
                                Budget used
                              </span>
                              <span
                                className={
                                  pct > 100
                                    ? "font-semibold text-danger"
                                    : "font-semibold text-primary"
                                }
                              >
                                {pct}%
                              </span>
                            </div>
                          );
                        }}
                      />
                    }
                  />
                  <Bar
                    dataKey="budget"
                    name="Budget"
                    fill="url(#dashBudgetGrad)"
                    radius={[8, 8, 0, 0]}
                  />
                  <Bar
                    dataKey="spent"
                    name="Spent"
                    fill="url(#dashSpentGrad)"
                    radius={[8, 8, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2">
                <PieChartIcon className="h-4 w-4 text-primary" />
                Trip Portfolio
              </CardTitle>
              <CardDescription>Click a status pill to filter trips</CardDescription>
            </CardHeader>
            <CardContent className="h-64 flex flex-col justify-between pt-2">
              <div className="relative h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={statusData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={48}
                      outerRadius={72}
                      paddingAngle={4}
                      stroke="none"
                    >
                      {statusData.map((entry) => (
                        <Cell
                          key={entry.status}
                          fill={STATUS_COLORS[entry.status] ?? "#4F46E5"}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      content={
                        <ChartTooltip
                          valueFormatter={(val) =>
                            `${val} ${val === 1 ? "trip" : "trips"}`
                          }
                        />
                      }
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-xl font-bold tabular-nums text-foreground">
                    {(data?.trips ?? []).length}
                  </span>
                  <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                    Trips
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap justify-center gap-1.5">
                {statusData.map((s) => {
                  const canFilter =
                    s.status === "upcoming" ||
                    s.status === "ongoing" ||
                    s.status === "completed";
                  const mappedTab =
                    s.status === "completed" ? "past" : s.status;
                  const active = canFilter && tab === mappedTab;
                  return (
                    <button
                      key={s.status}
                      type="button"
                      onClick={() => {
                        if (canFilter) {
                          setTab(
                            active
                              ? "all"
                              : (mappedTab as "upcoming" | "ongoing" | "past")
                          );
                        }
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium transition-all ${
                        canFilter ? "cursor-pointer hover:bg-primary/10" : ""
                      } ${
                        active
                          ? "bg-primary text-white shadow-xs"
                          : "bg-surface-muted text-foreground"
                      }`}
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{
                          backgroundColor: active
                            ? "#FFFFFF"
                            : (STATUS_COLORS[s.status] ?? "#4F46E5"),
                        }}
                      />
                      {s.name}: {s.value}
                    </button>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Filters & Search */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
          {(
            [
              ["all", "All"],
              ["ongoing", "Ongoing"],
              ["upcoming", "Upcoming"],
              ["past", "Past"],
              ["created", "Created"],
              ["joined", "Joined"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`px-4 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all cursor-pointer ${
                tab === key
                  ? "bg-primary text-white shadow-[0_2px_8px_rgba(79,70,229,0.28)]"
                  : "bg-surface border border-black/[0.06] text-muted-foreground hover:text-foreground"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex gap-2">
          <div className="relative flex-1 sm:w-56">
            <Search className="absolute left-3.5 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search trips..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 rounded-full"
            />
          </div>
          <Select
            value={sortBy}
            onChange={(e) =>
              setSortBy(e.target.value as "date" | "name" | "budget")
            }
            className="w-32 rounded-full"
          >
            <option value="date">Latest</option>
            <option value="name">Name</option>
            <option value="budget">Budget</option>
          </Select>
        </div>
      </div>

      {/* Trips Grid */}
      {filteredTrips.length === 0 ? (
        <EmptyState
          icon={Compass}
          title="No trips found"
          description="Create a new trip or join one using an invitation code from your friends."
          action={
            <div className="flex gap-2">
              <Link href="/dashboard/trips/create">
                <Button>Create Trip</Button>
              </Link>
              <Link href="/dashboard/join-trip">
                <Button variant="outline">Join Trip</Button>
              </Link>
            </div>
          }
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {filteredTrips.map((trip) => (
            <TripCard key={trip.id} trip={trip} />
          ))}
        </div>
      )}
    </div>
  );
}
