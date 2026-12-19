"use client";

import { use, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  BarChart3,
  Download,
  FileSpreadsheet,
  Loader2,
  Pencil,
  PieChart as PieChartIcon,
  TrendingUp,
  User,
  Users,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatMoney, toMajorUnits, toMinorUnits } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  CHART_PALETTE,
  ChartInsightPill,
  ChartTooltip,
} from "@/components/charts/chart-tooltip";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const CHART_COLORS = [
  "#4F46E5",
  "#16A34A",
  "#F59E0B",
  "#EC4899",
  "#06B6D4",
  "#8B5CF6",
];

type InsightTab = "all" | "categories" | "trends" | "members";

export default function AnalyticsPage({
  params,
}: {
  params: Promise<{ tripId: string }>;
}) {
  const { tripId } = use(params);
  const queryClient = useQueryClient();
  const [insightTab, setInsightTab] = useState<InsightTab>("all");

  const [personalModalOpen, setPersonalModalOpen] = useState(false);
  const [personalAmount, setPersonalAmount] = useState("");
  const [personalThreshold, setPersonalThreshold] = useState("80");

  const [tripBudgetModalOpen, setTripBudgetModalOpen] = useState(false);
  const [tripBudgetAmount, setTripBudgetAmount] = useState("");
  const [tripBudgetThreshold, setTripBudgetThreshold] = useState("80");

  const { data, isLoading } = useQuery({
    queryKey: ["trip-analytics", tripId],
    queryFn: async () => {
      const res = await fetch(`/api/trips/${tripId}/analytics`);
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
  });

  const savePersonalBudget = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/trips/${tripId}/personal-budget`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          budgetMinor: toMinorUnits(personalAmount || "0", currency),
          alertThresholdPercent: Math.min(
            100,
            Math.max(10, parseInt(personalThreshold || "80", 10))
          ),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to save budget");
      return json;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["trip-analytics", tripId] });
      setPersonalModalOpen(false);
      toast.success("Your individual trip budget has been saved!");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const saveTripBudget = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/trips/${tripId}/analytics`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          totalBudgetMinor: toMinorUnits(tripBudgetAmount || "0", currency),
          alertThresholdPercent: Math.min(
            100,
            Math.max(10, parseInt(tripBudgetThreshold || "80", 10))
          ),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to save trip budget");
      return json;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["trip-analytics", tripId] });
      queryClient.invalidateQueries({ queryKey: ["trip-detail", tripId] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-trips"] });
      setTripBudgetModalOpen(false);
      toast.success("Group trip budget updated!");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const currency = data?.currency || "INR";
  const summary = data?.summary;

  const [activeCategoryIdx, setActiveCategoryIdx] = useState<number | null>(
    null
  );

  const categories = useMemo(
    () =>
      (data?.categoryBreakdown ?? []).map(
        (c: { category: string; amountMinor: number; budgetMinor: number }) => ({
          name: c.category,
          amount: toMajorUnits(c.amountMinor, currency),
          budget: toMajorUnits(c.budgetMinor, currency),
          amountMinor: c.amountMinor,
        })
      ),
    [data?.categoryBreakdown, currency]
  );

  const memberSpending = useMemo(
    () =>
      (data?.memberSpending ?? []).map(
        (m: { name: string; paidMinor: number; shareMinor: number }) => ({
          name: m.name.split(" ")[0],
          fullName: m.name,
          paid: toMajorUnits(m.paidMinor, currency),
          share: toMajorUnits(m.shareMinor, currency),
        })
      ),
    [data?.memberSpending, currency]
  );

  const dailyWithCumulative = useMemo(() => {
    const sorted = data?.dailySpending ?? [];
    let running = 0;
    return sorted.map((d: { date: string; amountMinor: number }) => {
      const amt = toMajorUnits(d.amountMinor, currency);
      running += amt;
      return {
        date: d.date.slice(5),
        daily: amt,
        cumulative: Math.round(running * 100) / 100,
      };
    });
  }, [data?.dailySpending, currency]);

  const dailyInsights = useMemo(() => {
    if (dailyWithCumulative.length === 0) {
      return { avgDaily: 0, peakDay: null as { date: string; daily: number } | null };
    }
    const total = dailyWithCumulative.reduce(
      (s: number, d: { daily: number }) => s + d.daily,
      0
    );
    const avgDaily = Math.round((total / dailyWithCumulative.length) * 100) / 100;
    const peakDay = dailyWithCumulative.reduce(
      (best: { date: string; daily: number }, cur: { date: string; daily: number }) =>
        cur.daily > best.daily ? cur : best,
      dailyWithCumulative[0]
    );
    return { avgDaily, peakDay };
  }, [dailyWithCumulative]);

  if (isLoading) return <Skeleton className="h-96 w-full" />;

  const overAlert =
    summary?.totalBudgetMinor > 0 &&
    summary?.budgetUtilizationPercent >= summary?.alertThresholdPercent;

  const personal = data?.personalBudget;
  const personalOverAlert =
    personal?.isConfigured &&
    personal?.utilizationPercent >= personal?.alertThresholdPercent;
  const canEditTripBudget =
    data?.myRole === "owner" || data?.myRole === "admin";

  const totalMinor = summary?.totalExpensesMinor ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Budget & Visual Insights
          </h1>
          <p className="text-sm text-muted-foreground">
            Interactive spending graphs, category breakdown, and exports.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={`/api/trips/${tripId}/export/pdf`}>
            <Button size="sm">
              <Download className="h-4 w-4" />
              PDF Report
            </Button>
          </a>
          <a href={`/api/trips/${tripId}/export/csv?type=expenses`}>
            <Button variant="outline" size="sm">
              <FileSpreadsheet className="h-4 w-4" />
              Expenses CSV
            </Button>
          </a>
          <a href={`/api/trips/${tripId}/export/csv?type=members`}>
            <Button variant="outline" size="sm">
              Members CSV
            </Button>
          </a>
        </div>
      </div>

      {overAlert && (
        <div className="flex items-center gap-3 rounded-2xl border border-warning/40 bg-warning/10 p-4 text-sm">
          <AlertTriangle className="h-5 w-5 text-warning shrink-0" />
          <span>
            Budget utilization is at{" "}
            <strong>{summary.budgetUtilizationPercent}%</strong> (threshold:{" "}
            {summary.alertThresholdPercent}%).
          </span>
        </div>
      )}

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Card>
          <CardContent className="p-4 sm:p-5">
            <p className="text-xs text-muted-foreground">Total Expenses</p>
            <p className="mt-1.5 text-xl sm:text-2xl font-bold tabular-nums">
              {formatMoney(totalMinor, currency)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 sm:p-5">
            <p className="text-xs text-muted-foreground">Avg Daily Spend</p>
            <p className="mt-1.5 text-xl sm:text-2xl font-bold tabular-nums">
              {formatMoney(summary?.averageDailyExpenseMinor ?? 0, currency)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 sm:p-5">
            <p className="text-xs text-muted-foreground">Top Category</p>
            <p className="mt-1.5 text-lg sm:text-xl font-bold truncate">
              {summary?.highestSpendingCategory}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 sm:p-5">
            <p className="text-xs text-muted-foreground">Top Contributor</p>
            <p className="mt-1.5 text-lg sm:text-xl font-bold truncate">
              {summary?.highestContributingMember}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Trip Budget & Individual Budget Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Overall Group Trip Budget */}
        <Card>
          <CardHeader className="pb-3 flex flex-row items-start justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <TrendingUp className="h-4 w-4 text-primary" />
                Group Trip Budget
              </CardTitle>
              <CardDescription>
                Shared budget vs. total trip expenses
              </CardDescription>
            </div>
            {canEditTripBudget && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setTripBudgetAmount(
                    String(
                      toMajorUnits(summary?.totalBudgetMinor ?? 0, currency)
                    )
                  );
                  setTripBudgetThreshold(
                    String(summary?.alertThresholdPercent ?? 80)
                  );
                  setTripBudgetModalOpen(true);
                }}
              >
                <Pencil className="h-3.5 w-3.5" />
                {summary?.totalBudgetMinor > 0 ? "Edit" : "Set Budget"}
              </Button>
            )}
          </CardHeader>
          <CardContent className="space-y-3">
            {summary?.totalBudgetMinor > 0 ? (
              <>
                <div className="flex items-center justify-between text-sm">
                  <span className="font-semibold tabular-nums">
                    {formatMoney(totalMinor, currency)}{" "}
                    <span className="font-normal text-muted-foreground">
                      of {formatMoney(summary.totalBudgetMinor, currency)}
                    </span>
                  </span>
                  <span
                    className={`font-semibold tabular-nums ${
                      summary.remainingBudgetMinor < 0
                        ? "text-danger"
                        : "text-success"
                    }`}
                  >
                    {summary.remainingBudgetMinor < 0 ? "Over by " : "Left: "}
                    {formatMoney(
                      Math.abs(summary.remainingBudgetMinor),
                      currency
                    )}
                  </span>
                </div>
                <Progress
                  value={summary.budgetUtilizationPercent}
                  indicatorClassName={
                    summary.budgetUtilizationPercent > 100
                      ? "bg-danger"
                      : overAlert
                        ? "bg-warning"
                        : "bg-primary"
                  }
                />
                <p className="text-xs text-muted-foreground">
                  {summary.budgetUtilizationPercent}% utilized (alert at{" "}
                  {summary.alertThresholdPercent}%)
                </p>
              </>
            ) : (
              <p className="text-sm text-muted-foreground py-2">
                No group budget configured yet.
              </p>
            )}
          </CardContent>
        </Card>

        {/* My Individual Trip Budget */}
        <Card className="bg-gradient-to-br from-indigo-50/50 via-white to-white">
          <CardHeader className="pb-3 flex flex-row items-start justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <User className="h-4 w-4 text-primary" />
                My Individual Budget
              </CardTitle>
              <CardDescription>
                Your personal spending cap for this trip
              </CardDescription>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setPersonalAmount(
                  personal?.budgetMinor
                    ? String(toMajorUnits(personal.budgetMinor, currency))
                    : ""
                );
                setPersonalThreshold(
                  String(personal?.alertThresholdPercent ?? 80)
                );
                setPersonalModalOpen(true);
              }}
            >
              <Wallet className="h-3.5 w-3.5" />
              {personal?.isConfigured ? "Edit My Budget" : "Set My Budget"}
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {personal?.isConfigured ? (
              <>
                <div className="flex items-center justify-between text-sm">
                  <span className="font-semibold tabular-nums">
                    {formatMoney(personal.myShareMinor, currency)}{" "}
                    <span className="font-normal text-muted-foreground">
                      of {formatMoney(personal.budgetMinor, currency)}
                    </span>
                  </span>
                  <span
                    className={`font-semibold tabular-nums ${
                      personal.remainingMinor < 0
                        ? "text-danger"
                        : "text-success"
                    }`}
                  >
                    {personal.remainingMinor < 0 ? "Over by " : "Left: "}
                    {formatMoney(Math.abs(personal.remainingMinor), currency)}
                  </span>
                </div>
                <Progress
                  value={personal.utilizationPercent}
                  indicatorClassName={
                    personal.utilizationPercent > 100
                      ? "bg-danger"
                      : personalOverAlert
                        ? "bg-warning"
                        : "bg-success"
                  }
                />
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>
                    {personal.utilizationPercent}% of your personal cap (alert
                    at {personal.alertThresholdPercent}%)
                  </span>
                  {personalOverAlert && (
                    <span className="font-semibold text-warning">
                      Threshold reached
                    </span>
                  )}
                </div>
              </>
            ) : (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-1 text-sm text-muted-foreground">
                <span>
                  Your current expense share is{" "}
                  <strong className="text-foreground tabular-nums">
                    {formatMoney(personal?.myShareMinor ?? 0, currency)}
                  </strong>
                  . Set a personal cap to track your own spend.
                </span>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Interactive View Switcher */}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
        {(
          [
            ["all", "All Insights", BarChart3],
            ["categories", "Categories", PieChartIcon],
            ["trends", "Spend Trends", TrendingUp],
            ["members", "Members", Users],
          ] as const
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => setInsightTab(key)}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-medium whitespace-nowrap transition-all cursor-pointer ${
              insightTab === key
                ? "bg-primary text-white shadow-[0_2px_8px_rgba(79,70,229,0.28)]"
                : "bg-surface border border-black/[0.06] text-muted-foreground hover:text-foreground"
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
        {(insightTab === "all" || insightTab === "categories") && (
          <Card>
            <CardHeader>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <CardTitle>Category Breakdown</CardTitle>
                  <CardDescription>
                    Hover or tap a category to inspect share & budget
                  </CardDescription>
                </div>
                {categories.length > 0 && (
                  <ChartInsightPill
                    label="Top"
                    value={categories[0].name}
                    tone="primary"
                  />
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {categories.length === 0 ? (
                <p className="text-sm text-muted-foreground py-8 text-center">
                  No expense data yet.
                </p>
              ) : (
                <>
                  <div className="relative h-60">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={categories}
                          dataKey="amount"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={56}
                          outerRadius={86}
                          paddingAngle={3}
                          stroke="none"
                          onMouseEnter={(_, idx) => setActiveCategoryIdx(idx)}
                          onMouseLeave={() => setActiveCategoryIdx(null)}
                        >
                          {categories.map((_: unknown, idx: number) => (
                            <Cell
                              key={idx}
                              fill={CHART_PALETTE[idx % CHART_PALETTE.length]}
                              opacity={
                                activeCategoryIdx === null ||
                                activeCategoryIdx === idx
                                  ? 1
                                  : 0.35
                              }
                            />
                          ))}
                        </Pie>
                        <Tooltip
                          content={
                            <ChartTooltip
                              valueFormatter={(val) =>
                                `${currency} ${val.toLocaleString()}`
                              }
                            />
                          }
                        />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-6">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground truncate max-w-[110px]">
                        {activeCategoryIdx !== null &&
                        categories[activeCategoryIdx]
                          ? categories[activeCategoryIdx].name
                          : "Total Spend"}
                      </span>
                      <span className="text-sm sm:text-base font-bold tabular-nums text-foreground">
                        {activeCategoryIdx !== null &&
                        categories[activeCategoryIdx]
                          ? formatMoney(
                              categories[activeCategoryIdx].amountMinor,
                              currency
                            )
                          : formatMoney(totalMinor, currency)}
                      </span>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    {categories.map(
                      (
                        c: { name: string; amountMinor: number },
                        idx: number
                      ) => {
                        const pct =
                          totalMinor > 0
                            ? Math.round((c.amountMinor / totalMinor) * 100)
                            : 0;
                        const active = activeCategoryIdx === idx;
                        return (
                          <button
                            key={c.name}
                            type="button"
                            onMouseEnter={() => setActiveCategoryIdx(idx)}
                            onMouseLeave={() => setActiveCategoryIdx(null)}
                            onClick={() =>
                              setActiveCategoryIdx(active ? null : idx)
                            }
                            className={`w-full flex items-center justify-between text-xs rounded-xl px-2.5 py-1.5 transition-colors cursor-pointer ${
                              active
                                ? "bg-primary/10"
                                : "hover:bg-surface-muted/70"
                            }`}
                          >
                            <span className="flex items-center gap-2 font-medium">
                              <span
                                className="h-2.5 w-2.5 rounded-full shrink-0"
                                style={{
                                  backgroundColor:
                                    CHART_PALETTE[idx % CHART_PALETTE.length],
                                }}
                              />
                              {c.name}
                            </span>
                            <span className="tabular-nums text-muted-foreground">
                              <strong className="text-foreground">
                                {formatMoney(c.amountMinor, currency)}
                              </strong>{" "}
                              ({pct}%)
                            </span>
                          </button>
                        );
                      }
                    )}
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        )}

        {(insightTab === "all" || insightTab === "members") && (
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <CardTitle>Member Paid vs. Fair Share</CardTitle>
                  <CardDescription>
                    Contributions compared to assigned expense shares
                  </CardDescription>
                </div>
                <span className="inline-flex items-center gap-2 rounded-full bg-surface-muted px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-primary" />
                    Paid
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                    Share
                  </span>
                </span>
              </div>
            </CardHeader>
            <CardContent className="h-80">
              {memberSpending.length === 0 ? (
                <p className="text-sm text-muted-foreground py-8 text-center">
                  No member data yet.
                </p>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={memberSpending} barGap={6}>
                    <defs>
                      <linearGradient id="memPaidGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#4F46E5" stopOpacity={1} />
                        <stop offset="100%" stopColor="#818CF8" stopOpacity={0.85} />
                      </linearGradient>
                      <linearGradient id="memShareGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#10B981" stopOpacity={1} />
                        <stop offset="100%" stopColor="#34D399" stopOpacity={0.85} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="#E5E7EB"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="name"
                      fontSize={12}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis fontSize={12} tickLine={false} axisLine={false} />
                    <Tooltip
                      cursor={{ fill: "rgba(79,70,229,0.05)" }}
                      content={
                        <ChartTooltip
                          valueFormatter={(val) =>
                            `${currency} ${val.toLocaleString()}`
                          }
                          footerRenderer={(items) => {
                            const p = Number(
                              items.find((i) => i.dataKey === "paid")?.value ?? 0
                            );
                            const sh = Number(
                              items.find((i) => i.dataKey === "share")?.value ?? 0
                            );
                            const net = Math.round((p - sh) * 100) / 100;
                            return (
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="text-muted-foreground">
                                  Net Balance
                                </span>
                                <span
                                  className={
                                    net >= 0
                                      ? "font-semibold text-emerald-600"
                                      : "font-semibold text-rose-600"
                                  }
                                >
                                  {net >= 0 ? "+" : ""}
                                  {currency} {net.toLocaleString()}
                                </span>
                              </div>
                            );
                          }}
                        />
                      }
                    />
                    <Bar
                      dataKey="paid"
                      name="Paid"
                      fill="url(#memPaidGrad)"
                      radius={[8, 8, 0, 0]}
                    />
                    <Bar
                      dataKey="share"
                      name="Share"
                      fill="url(#memShareGrad)"
                      radius={[8, 8, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        )}

        {(insightTab === "all" || insightTab === "trends") && (
          <Card className="lg:col-span-2">
            <CardHeader>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <CardTitle>Daily & Cumulative Spend Curve</CardTitle>
                  <CardDescription>
                    Track daily spending spikes alongside cumulative trip expenditure
                  </CardDescription>
                </div>
                {dailyInsights.peakDay && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <ChartInsightPill
                      label="Daily Avg"
                      value={`${currency} ${dailyInsights.avgDaily.toLocaleString()}`}
                      tone="neutral"
                    />
                    <ChartInsightPill
                      label="Peak"
                      value={`${dailyInsights.peakDay.date} (${currency} ${dailyInsights.peakDay.daily.toLocaleString()})`}
                      tone="primary"
                    />
                  </div>
                )}
              </div>
            </CardHeader>
            <CardContent className="h-72">
              {dailyWithCumulative.length === 0 ? (
                <p className="text-sm text-muted-foreground py-8 text-center">
                  No daily data yet.
                </p>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={dailyWithCumulative}>
                    <defs>
                      <linearGradient id="cumGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#4F46E5" stopOpacity={0.28} />
                        <stop offset="95%" stopColor="#4F46E5" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="dailyGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10B981" stopOpacity={0.22} />
                        <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="#E5E7EB"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="date"
                      fontSize={12}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis fontSize={12} tickLine={false} axisLine={false} />
                    <Tooltip
                      content={
                        <ChartTooltip
                          valueFormatter={(val) =>
                            `${currency} ${val.toLocaleString()}`
                          }
                        />
                      }
                    />
                    {dailyInsights.avgDaily > 0 && (
                      <ReferenceLine
                        y={dailyInsights.avgDaily}
                        stroke="#94A3B8"
                        strokeDasharray="4 4"
                      />
                    )}
                    <Area
                      type="monotone"
                      dataKey="cumulative"
                      name="Cumulative Spend"
                      stroke="#4F46E5"
                      strokeWidth={2.5}
                      fill="url(#cumGrad)"
                    />
                    <Area
                      type="monotone"
                      dataKey="daily"
                      name="Daily Spend"
                      stroke="#10B981"
                      strokeWidth={2}
                      fill="url(#dailyGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        )}
      </div>

      {/* Set My Individual Budget Dialog */}
      <Dialog open={personalModalOpen} onOpenChange={setPersonalModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>My Individual Trip Budget</DialogTitle>
            <DialogDescription>
              Set your own personal spending limit for this trip. Only you can
              see and manage this budget.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              savePersonalBudget.mutate();
            }}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label htmlFor="personalBudgetAmt">
                Personal Budget ({currency})
              </Label>
              <Input
                id="personalBudgetAmt"
                type="number"
                step="0.01"
                min="0"
                placeholder="15000"
                value={personalAmount}
                onChange={(e) => setPersonalAmount(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="personalThreshold">Alert Threshold (%)</Label>
              <Input
                id="personalThreshold"
                type="number"
                min="10"
                max="100"
                value={personalThreshold}
                onChange={(e) => setPersonalThreshold(e.target.value)}
                required
              />
            </div>
            <Button
              type="submit"
              className="w-full"
              disabled={savePersonalBudget.isPending}
            >
              {savePersonalBudget.isPending && (
                <Loader2 className="h-4 w-4 animate-spin" />
              )}
              Save My Budget
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Group Trip Budget Dialog */}
      <Dialog
        open={tripBudgetModalOpen}
        onOpenChange={setTripBudgetModalOpen}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Group Trip Budget</DialogTitle>
            <DialogDescription>
              Set the overall estimated budget for the entire trip.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveTripBudget.mutate();
            }}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label htmlFor="tripBudgetAmt">
                Total Trip Budget ({currency})
              </Label>
              <Input
                id="tripBudgetAmt"
                type="number"
                step="0.01"
                min="0"
                placeholder="50000"
                value={tripBudgetAmount}
                onChange={(e) => setTripBudgetAmount(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tripBudgetThreshold">Alert Threshold (%)</Label>
              <Input
                id="tripBudgetThreshold"
                type="number"
                min="10"
                max="100"
                value={tripBudgetThreshold}
                onChange={(e) => setTripBudgetThreshold(e.target.value)}
                required
              />
            </div>
            <Button
              type="submit"
              className="w-full"
              disabled={saveTripBudget.isPending}
            >
              {saveTripBudget.isPending && (
                <Loader2 className="h-4 w-4 animate-spin" />
              )}
              Save Trip Budget
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
