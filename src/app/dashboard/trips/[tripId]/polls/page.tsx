"use client";

import { use, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BarChart3,
  Calendar,
  Car,
  Check,
  Compass,
  Hotel,
  Loader2,
  Lock,
  LockOpen,
  MapPin,
  Plus,
  Sparkles,
  Trash2,
  Trophy,
  Users,
  Utensils,
  Vote,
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
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/common/empty-state";
import { ConfirmationDialog } from "@/components/common/confirmation-dialog";
import { UserAvatar } from "@/components/common/user-avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { ChartTooltip } from "@/components/charts/chart-tooltip";

const POLL_CATEGORIES = [
  { id: "destinations", label: "Destinations", icon: MapPin },
  { id: "hotels", label: "Hotels", icon: Hotel },
  { id: "restaurants", label: "Restaurants", icon: Utensils },
  { id: "activities", label: "Activities", icon: Compass },
  { id: "travel_dates", label: "Travel Dates", icon: Calendar },
  { id: "transportation", label: "Transportation", icon: Car },
  { id: "custom", label: "Other Topic", icon: Sparkles },
] as const;

const CHART_COLORS = [
  "#4F46E5",
  "#16A34A",
  "#F59E0B",
  "#EC4899",
  "#06B6D4",
  "#8B5CF6",
];

interface PollOptionItem {
  id: string;
  label: string;
  details: string | null;
  votesCount: number;
  percentage: number;
  voters: Array<{ userId: string; name: string; image: string | null }>;
}

interface PollItem {
  id: string;
  title: string;
  description: string | null;
  category: string;
  allowMultiple: boolean;
  status: "open" | "closed";
  closesAt: string | null;
  totalVotes: number;
  uniqueVoters: number;
  participationRate: number;
  nonVoters: Array<{ userId: string; name: string; image: string | null }>;
  leadingOptionLabels: string[];
  hasTie: boolean;
  myVotedOptionIds: string[];
  options: PollOptionItem[];
}

interface PollAnalyticsSummary {
  totalPolls: number;
  openPolls: number;
  closedPolls: number;
  totalVotesCast: number;
  totalMembers: number;
  overallParticipationRate: number;
  categoryBreakdown: Array<{ category: string; polls: number; votes: number }>;
}

export default function PollsPage({
  params,
}: {
  params: Promise<{ tripId: string }>;
}) {
  const { tripId } = use(params);
  const queryClient = useQueryClient();

  const [viewMode, setViewMode] = useState<"polls" | "analytics">("polls");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [createOpen, setCreateOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [votingOptionId, setVotingOptionId] = useState<string | null>(null);
  const [analyticsPoll, setAnalyticsPoll] = useState<PollItem | null>(null);

  // Create Poll Form
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("destinations");
  const [allowMultiple, setAllowMultiple] = useState(false);
  const [options, setOptions] = useState([
    { label: "", details: "" },
    { label: "", details: "" },
  ]);

  // Add Option inline state
  const [addingToPollId, setAddingToPollId] = useState<string | null>(null);
  const [newOptionLabel, setNewOptionLabel] = useState("");

  const { data, isLoading } = useQuery<{
    polls: PollItem[];
    isOwner: boolean;
    analytics: PollAnalyticsSummary;
  }>({
    queryKey: ["trip-polls", tripId],
    queryFn: async () => {
      const res = await fetch(`/api/trips/${tripId}/polls`);
      if (!res.ok) throw new Error("Failed to load polls");
      return res.json();
    },
  });

  const createPoll = useMutation({
    mutationFn: async () => {
      const cleanOptions = options
        .map((o) => ({ label: o.label.trim(), details: o.details.trim() }))
        .filter((o) => o.label.length > 0);
      if (cleanOptions.length < 2) {
        throw new Error("Please provide at least 2 poll options");
      }

      const res = await fetch(`/api/trips/${tripId}/polls`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim() || undefined,
          category,
          allowMultiple,
          options: cleanOptions,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to create poll");
      return json;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["trip-polls", tripId] });
      setCreateOpen(false);
      setTitle("");
      setDescription("");
      setAllowMultiple(false);
      setOptions([
        { label: "", details: "" },
        { label: "", details: "" },
      ]);
      toast.success("Poll created! Members can now vote.");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const castVote = useMutation({
    mutationFn: async (input: { pollId: string; optionId: string }) => {
      setVotingOptionId(input.optionId);
      const res = await fetch(
        `/api/trips/${tripId}/polls/${input.pollId}/vote`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ optionId: input.optionId }),
        }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to record vote");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["trip-polls", tripId] });
    },
    onError: (err: Error) => toast.error(err.message),
    onSettled: () => setVotingOptionId(null),
  });

  const updatePoll = useMutation({
    mutationFn: async (input: {
      pollId: string;
      status?: "open" | "closed";
      addOption?: { label: string };
    }) => {
      const res = await fetch(`/api/trips/${tripId}/polls/${input.pollId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: input.status,
          addOption: input.addOption,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to update poll");
    },
    onSuccess: () => {
      setAddingToPollId(null);
      setNewOptionLabel("");
      queryClient.invalidateQueries({ queryKey: ["trip-polls", tripId] });
      toast.success("Poll updated");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deletePoll = useMutation({
    mutationFn: async (pollId: string) => {
      const res = await fetch(`/api/trips/${tripId}/polls/${pollId}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to delete poll");
    },
    onSuccess: () => {
      setDeleteId(null);
      queryClient.invalidateQueries({ queryKey: ["trip-polls", tripId] });
      toast.success("Poll deleted");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const polls = useMemo(() => {
    const list = data?.polls ?? [];
    if (categoryFilter === "all") return list;
    return list.filter((p) => p.category === categoryFilter);
  }, [data?.polls, categoryFilter]);

  const participationChartData = useMemo(() => {
    return (data?.polls ?? []).map((p) => ({
      name: p.title.length > 18 ? p.title.slice(0, 18) + "…" : p.title,
      participation: p.participationRate,
      votes: p.totalVotes,
    }));
  }, [data?.polls]);

  if (isLoading) return <Skeleton className="h-96 w-full" />;

  const isOwner = Boolean(data?.isOwner);
  const analytics = data?.analytics;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Group Voting & Polls
          </h1>
          <p className="text-sm text-muted-foreground">
            {isOwner
              ? "Organize polls, collect votes, and inspect complete poll analytics."
              : "Vote on trip choices and view live poll result analytics."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-full border border-black/[0.06] bg-surface p-1">
            <button
              type="button"
              onClick={() => setViewMode("polls")}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-all cursor-pointer ${
                viewMode === "polls"
                  ? "bg-primary text-white shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Vote className="h-3.5 w-3.5" />
              Polls
            </button>
            <button
              type="button"
              onClick={() => setViewMode("analytics")}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-all cursor-pointer ${
                viewMode === "analytics"
                  ? "bg-primary text-white shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5" />
              Result Analytics
            </button>
          </div>

          {isOwner && (
            <Button onClick={() => setCreateOpen(true)} size="sm">
              <Plus className="h-4 w-4" />
              Create Poll
            </Button>
          )}
        </div>
      </div>

      {viewMode === "analytics" ? (
        <div className="space-y-6">
          {/* Analytics Summary KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <Card>
              <CardContent className="p-4 sm:p-5">
                <p className="text-xs text-muted-foreground">Total Polls</p>
                <p className="mt-1.5 text-2xl font-bold tabular-nums">
                  {analytics?.totalPolls ?? 0}
                </p>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  {analytics?.openPolls ?? 0} open ·{" "}
                  {analytics?.closedPolls ?? 0} closed
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 sm:p-5">
                <p className="text-xs text-muted-foreground">Total Votes Cast</p>
                <p className="mt-1.5 text-2xl font-bold tabular-nums">
                  {analytics?.totalVotesCast ?? 0}
                </p>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  Across all topics
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 sm:p-5">
                <p className="text-xs text-muted-foreground">
                  Avg Participation
                </p>
                <p className="mt-1.5 text-2xl font-bold tabular-nums text-primary">
                  {analytics?.overallParticipationRate ?? 0}%
                </p>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  {analytics?.totalMembers ?? 0} trip members
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 sm:p-5">
                <p className="text-xs text-muted-foreground">Active Topics</p>
                <p className="mt-1.5 text-2xl font-bold tabular-nums">
                  {analytics?.categoryBreakdown?.length ?? 0}
                </p>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  Poll categories
                </p>
              </CardContent>
            </Card>
          </div>

          {(data?.polls ?? []).length === 0 ? (
            <EmptyState
              icon={BarChart3}
              title="No poll analytics yet"
              description="Once polls are created and members vote, complete result graphs appear here."
            />
          ) : (
            <>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
                <Card>
                  <CardHeader>
                    <CardTitle>Votes & Polls by Topic</CardTitle>
                    <CardDescription>
                      Engagement across trip decision categories
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={analytics?.categoryBreakdown ?? []}
                        barGap={6}
                      >
                        <defs>
                          <linearGradient id="pollVotesGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#4F46E5" stopOpacity={1} />
                            <stop offset="100%" stopColor="#818CF8" stopOpacity={0.85} />
                          </linearGradient>
                          <linearGradient id="pollCountGrad" x1="0" y1="0" x2="0" y2="1">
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
                          dataKey="category"
                          fontSize={11}
                          tickLine={false}
                          axisLine={false}
                        />
                        <YAxis fontSize={11} tickLine={false} axisLine={false} />
                        <Tooltip
                          cursor={{ fill: "rgba(79,70,229,0.05)" }}
                          content={<ChartTooltip />}
                        />
                        <Bar
                          dataKey="votes"
                          name="Votes"
                          fill="url(#pollVotesGrad)"
                          radius={[8, 8, 0, 0]}
                        />
                        <Bar
                          dataKey="polls"
                          name="Polls"
                          fill="url(#pollCountGrad)"
                          radius={[8, 8, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Member Participation (%)</CardTitle>
                    <CardDescription>
                      Percentage of trip members who voted in each poll
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={participationChartData}>
                        <defs>
                          <linearGradient id="pollPartGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#6366F1" stopOpacity={1} />
                            <stop offset="100%" stopColor="#A5B4FC" stopOpacity={0.85} />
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
                        <YAxis
                          domain={[0, 100]}
                          fontSize={11}
                          tickLine={false}
                          axisLine={false}
                        />
                        <Tooltip
                          cursor={{ fill: "rgba(79,70,229,0.05)" }}
                          content={
                            <ChartTooltip valueFormatter={(v) => `${v}%`} />
                          }
                        />
                        <Bar
                          dataKey="participation"
                          name="Participation"
                          fill="url(#pollPartGrad)"
                          radius={[8, 8, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>
              </div>

              {/* Per-Poll Results Summary Table */}
              <Card>
                <CardHeader>
                  <CardTitle>Complete Poll Results Summary</CardTitle>
                  <CardDescription>
                    Click any poll to inspect full voter breakdown and charts
                  </CardDescription>
                </CardHeader>
                <CardContent className="divide-y divide-border">
                  {(data?.polls ?? []).map((poll) => (
                    <div
                      key={poll.id}
                      onClick={() => setAnalyticsPoll(poll)}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3.5 first:pt-1 last:pb-1 cursor-pointer hover:bg-surface-muted/40 rounded-xl px-2 transition-colors"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-semibold text-sm">{poll.title}</p>
                          <Badge
                            variant={
                              poll.status === "open" ? "success" : "secondary"
                            }
                          >
                            {poll.status}
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {poll.leadingOptionLabels.length > 0 ? (
                            <span className="inline-flex items-center gap-1 text-foreground font-medium">
                              <Trophy className="h-3 w-3 text-warning" />
                              {poll.hasTie ? "Tie: " : "Leading: "}
                              {poll.leadingOptionLabels.join(", ")}
                            </span>
                          ) : (
                            "No votes cast yet"
                          )}
                        </p>
                      </div>
                      <div className="flex items-center gap-3 shrink-0 text-xs">
                        <span className="tabular-nums text-muted-foreground">
                          {poll.totalVotes} votes · {poll.participationRate}%
                          participation
                        </span>
                        <Button variant="outline" size="sm">
                          <BarChart3 className="h-3.5 w-3.5" />
                          Inspect
                        </Button>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </>
          )}
        </div>
      ) : (
        <>
          {/* Category Filter Pills */}
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
            <button
              type="button"
              onClick={() => setCategoryFilter("all")}
              className={`px-4 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all cursor-pointer ${
                categoryFilter === "all"
                  ? "bg-primary text-white shadow-[0_2px_8px_rgba(79,70,229,0.28)]"
                  : "bg-surface border border-black/[0.06] text-muted-foreground hover:text-foreground"
              }`}
            >
              All Topics
            </button>
            {POLL_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryFilter(cat.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all cursor-pointer ${
                  categoryFilter === cat.id
                    ? "bg-primary text-white shadow-[0_2px_8px_rgba(79,70,229,0.28)]"
                    : "bg-surface border border-black/[0.06] text-muted-foreground hover:text-foreground"
                }`}
              >
                <cat.icon className="h-3.5 w-3.5" />
                {cat.label}
              </button>
            ))}
          </div>

          {/* Polls Grid */}
          {polls.length === 0 ? (
            <EmptyState
              icon={Vote}
              title="No polls in this topic"
              description={
                isOwner
                  ? "Create a poll to let your travel crew vote on destinations, hotels, dates, or activities."
                  : "Your trip owner hasn't posted any polls here yet."
              }
              action={
                isOwner ? (
                  <Button onClick={() => setCreateOpen(true)}>
                    Create Poll
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
              {polls.map((poll) => {
                const catMeta =
                  POLL_CATEGORIES.find((c) => c.id === poll.category) ??
                  POLL_CATEGORIES[6];
                const CatIcon = catMeta.icon;
                const maxVotes = Math.max(
                  0,
                  ...poll.options.map((o) => o.votesCount)
                );

                return (
                  <Card key={poll.id} className="flex flex-col justify-between">
                    <CardHeader className="pb-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant="default" className="gap-1">
                            <CatIcon className="h-3 w-3" />
                            {catMeta.label}
                          </Badge>
                          <Badge
                            variant={
                              poll.status === "open" ? "success" : "secondary"
                            }
                          >
                            {poll.status === "open" ? "Open" : "Closed"}
                          </Badge>
                          <Badge variant="outline">
                            {poll.allowMultiple
                              ? "Multiple Choice"
                              : "Single Choice"}
                          </Badge>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-primary"
                            title="View poll analytics"
                            onClick={() => setAnalyticsPoll(poll)}
                          >
                            <BarChart3 className="h-3.5 w-3.5" />
                          </Button>
                          {isOwner && (
                            <>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-muted-foreground"
                                title={
                                  poll.status === "open"
                                    ? "Close poll"
                                    : "Reopen poll"
                                }
                                disabled={updatePoll.isPending}
                                onClick={() =>
                                  updatePoll.mutate({
                                    pollId: poll.id,
                                    status:
                                      poll.status === "open"
                                        ? "closed"
                                        : "open",
                                  })
                                }
                              >
                                {poll.status === "open" ? (
                                  <Lock className="h-3.5 w-3.5" />
                                ) : (
                                  <LockOpen className="h-3.5 w-3.5" />
                                )}
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-muted-foreground hover:text-danger"
                                title="Delete poll"
                                onClick={() => setDeleteId(poll.id)}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </>
                          )}
                        </div>
                      </div>

                      <CardTitle className="pt-2 text-lg">
                        {poll.title}
                      </CardTitle>
                      {poll.description && (
                        <CardDescription>{poll.description}</CardDescription>
                      )}
                    </CardHeader>

                    <CardContent className="space-y-3">
                      <div className="space-y-2.5">
                        {poll.options.map((opt) => {
                          const pct = opt.percentage;
                          const selected = poll.myVotedOptionIds.includes(
                            opt.id
                          );
                          const isLeading =
                            maxVotes > 0 && opt.votesCount === maxVotes;
                          const isVotingThis = votingOptionId === opt.id;

                          return (
                            <button
                              key={opt.id}
                              type="button"
                              disabled={
                                poll.status !== "open" || castVote.isPending
                              }
                              onClick={() =>
                                castVote.mutate({
                                  pollId: poll.id,
                                  optionId: opt.id,
                                })
                              }
                              className={`relative w-full overflow-hidden rounded-2xl border p-3.5 text-left transition-all ${
                                selected
                                  ? "border-primary bg-primary/[0.04] ring-1 ring-primary/30"
                                  : "border-black/[0.07] bg-surface hover:border-primary/40"
                              } ${
                                poll.status === "open"
                                  ? "cursor-pointer"
                                  : "cursor-default opacity-85"
                              }`}
                            >
                              <div
                                className={`absolute inset-y-0 left-0 transition-all duration-500 ${
                                  selected
                                    ? "bg-primary/12"
                                    : isLeading
                                      ? "bg-emerald-500/10"
                                      : "bg-surface-muted/70"
                                }`}
                                style={{ width: `${pct}%` }}
                              />

                              <div className="relative flex items-center justify-between gap-3">
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <div
                                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-xs ${
                                      selected
                                        ? "border-primary bg-primary text-white"
                                        : "border-border bg-white"
                                    }`}
                                  >
                                    {isVotingThis ? (
                                      <Loader2 className="h-3 w-3 animate-spin" />
                                    ) : selected ? (
                                      <Check className="h-3 w-3" />
                                    ) : null}
                                  </div>
                                  <div className="min-w-0">
                                    <p className="text-sm font-semibold truncate">
                                      {opt.label}
                                    </p>
                                    {opt.details && (
                                      <p className="text-xs text-muted-foreground truncate">
                                        {opt.details}
                                      </p>
                                    )}
                                  </div>
                                </div>

                                <div className="flex items-center gap-2 shrink-0">
                                  {opt.voters.length > 0 && (
                                    <div className="hidden sm:flex -space-x-1.5">
                                      {opt.voters.slice(0, 3).map((v) => (
                                        <UserAvatar
                                          key={v.userId}
                                          name={v.name}
                                          image={v.image}
                                          size="xs"
                                          className="h-5 w-5 text-[9px] ring-1 ring-white"
                                        />
                                      ))}
                                    </div>
                                  )}
                                  <span className="text-xs font-bold tabular-nums text-foreground">
                                    {pct}%
                                  </span>
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      {isOwner && poll.status === "open" && (
                        <div>
                          {addingToPollId === poll.id ? (
                            <form
                              onSubmit={(e) => {
                                e.preventDefault();
                                if (!newOptionLabel.trim()) return;
                                updatePoll.mutate({
                                  pollId: poll.id,
                                  addOption: { label: newOptionLabel.trim() },
                                });
                              }}
                              className="flex gap-2 pt-1"
                            >
                              <Input
                                placeholder="New option..."
                                value={newOptionLabel}
                                onChange={(e) =>
                                  setNewOptionLabel(e.target.value)
                                }
                                className="h-9 text-xs"
                                autoFocus
                              />
                              <Button
                                type="submit"
                                size="sm"
                                disabled={updatePoll.isPending}
                              >
                                {updatePoll.isPending ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  "Add"
                                )}
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => setAddingToPollId(null)}
                              >
                                Cancel
                              </Button>
                            </form>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setAddingToPollId(poll.id)}
                              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline cursor-pointer"
                            >
                              <Plus className="h-3.5 w-3.5" />
                              Add option
                            </button>
                          )}
                        </div>
                      )}

                      <div className="flex items-center justify-between pt-2 border-t border-border text-xs text-muted-foreground">
                        <span>
                          {poll.totalVotes}{" "}
                          {poll.totalVotes === 1 ? "vote" : "votes"} ·{" "}
                          {poll.participationRate}% voted
                        </span>
                        <button
                          type="button"
                          onClick={() => setAnalyticsPoll(poll)}
                          className="font-medium text-primary hover:underline cursor-pointer"
                        >
                          View Analytics →
                        </button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Per-Poll Detailed Analytics Dialog */}
      <Dialog
        open={Boolean(analyticsPoll)}
        onOpenChange={(open) => !open && setAnalyticsPoll(null)}
      >
        <DialogContent className="max-w-2xl">
          {analyticsPoll && (
            <>
              <DialogHeader>
                <DialogTitle>{analyticsPoll.title}</DialogTitle>
                <DialogDescription>
                  {analyticsPoll.totalVotes} total votes ·{" "}
                  {analyticsPoll.uniqueVoters} members voted (
                  {analyticsPoll.participationRate}% participation)
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-5">
                {/* Leading / Tie Banner */}
                <div className="flex items-center gap-2.5 rounded-2xl border border-primary/20 bg-primary/5 p-3.5 text-sm">
                  <Trophy className="h-4 w-4 text-warning shrink-0" />
                  {analyticsPoll.leadingOptionLabels.length > 0 ? (
                    <span>
                      <strong>
                        {analyticsPoll.hasTie ? "Current Tie:" : "Leading Choice:"}
                      </strong>{" "}
                      {analyticsPoll.leadingOptionLabels.join(", ")}
                    </span>
                  ) : (
                    <span>No votes have been cast yet.</span>
                  )}
                </div>

                {/* Charts */}
                {analyticsPoll.totalVotes > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="h-52 rounded-2xl border border-border bg-surface-muted/30 p-3">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={analyticsPoll.options.map((o) => ({
                            name:
                              o.label.length > 12
                                ? o.label.slice(0, 12) + "…"
                                : o.label,
                            votes: o.votesCount,
                          }))}
                        >
                          <defs>
                            <linearGradient id="modalPollBarGrad" x1="0" y1="0" x2="0" y2="1">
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
                            fontSize={10}
                            tickLine={false}
                            axisLine={false}
                          />
                          <YAxis
                            allowDecimals={false}
                            fontSize={10}
                            tickLine={false}
                            axisLine={false}
                          />
                          <Tooltip
                            cursor={{ fill: "rgba(79,70,229,0.05)" }}
                            content={
                              <ChartTooltip
                                valueFormatter={(v) =>
                                  `${v} ${v === 1 ? "vote" : "votes"}`
                                }
                              />
                            }
                          />
                          <Bar
                            dataKey="votes"
                            name="Votes"
                            fill="url(#modalPollBarGrad)"
                            radius={[8, 8, 0, 0]}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>

                    <div className="relative h-52 rounded-2xl border border-border bg-surface-muted/30 p-3">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={analyticsPoll.options.map((o) => ({
                              name: o.label,
                              value: o.votesCount,
                            }))}
                            dataKey="value"
                            nameKey="name"
                            cx="50%"
                            cy="50%"
                            innerRadius={38}
                            outerRadius={66}
                            paddingAngle={3}
                            stroke="none"
                          >
                            {analyticsPoll.options.map((_, idx) => (
                              <Cell
                                key={idx}
                                fill={CHART_COLORS[idx % CHART_COLORS.length]}
                              />
                            ))}
                          </Pie>
                          <Tooltip
                            content={
                              <ChartTooltip
                                valueFormatter={(v) =>
                                  `${v} ${v === 1 ? "vote" : "votes"}`
                                }
                              />
                            }
                          />
                        </PieChart>
                      </ResponsiveContainer>
                      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                        <span className="text-base font-bold tabular-nums">
                          {analyticsPoll.totalVotes}
                        </span>
                        <span className="text-[9px] uppercase tracking-wider text-muted-foreground">
                          Votes
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Voter Breakdown per Option */}
                <div className="space-y-2.5">
                  <Label className="text-xs uppercase tracking-wider text-muted-foreground">
                    Option Breakdown & Voters
                  </Label>
                  <div className="divide-y divide-border rounded-2xl border border-border">
                    {analyticsPoll.options.map((opt, idx) => (
                      <div key={opt.id} className="p-3.5 space-y-2">
                        <div className="flex items-center justify-between text-sm">
                          <span className="font-semibold flex items-center gap-2">
                            <span
                              className="h-2.5 w-2.5 rounded-full"
                              style={{
                                backgroundColor:
                                  CHART_COLORS[idx % CHART_COLORS.length],
                              }}
                            />
                            {opt.label}
                          </span>
                          <span className="font-bold tabular-nums text-xs">
                            {opt.votesCount}{" "}
                            {opt.votesCount === 1 ? "vote" : "votes"} (
                            {opt.percentage}%)
                          </span>
                        </div>
                        {opt.voters.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {opt.voters.map((v) => (
                              <span
                                key={v.userId}
                                className="inline-flex items-center gap-1.5 rounded-full bg-surface-muted px-2.5 py-0.5 text-xs"
                              >
                                <UserAvatar
                                  name={v.name}
                                  image={v.image}
                                  size="xs"
                                  className="h-4 w-4 text-[8px]"
                                />
                                {v.name}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <p className="text-xs text-muted-foreground">
                            No votes for this choice
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Pending / Non-Voters */}
                {analyticsPoll.nonVoters.length > 0 && (
                  <div className="space-y-1.5">
                    <Label className="text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                      <Users className="h-3.5 w-3.5" />
                      Yet to Vote ({analyticsPoll.nonVoters.length})
                    </Label>
                    <div className="flex flex-wrap gap-1.5">
                      {analyticsPoll.nonVoters.map((m) => (
                        <span
                          key={m.userId}
                          className="inline-flex items-center gap-1.5 rounded-full border border-border px-2.5 py-0.5 text-xs text-muted-foreground"
                        >
                          {m.name}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Create Poll Dialog (Owner Only) */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Create Group Poll</DialogTitle>
            <DialogDescription>
              Ask your trip members to vote on destinations, hotels,
              restaurants, activities, dates, or transport.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createPoll.mutate();
            }}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label htmlFor="pollTitle">Poll Question</Label>
              <Input
                id="pollTitle"
                placeholder="Where should we stay in Darjeeling?"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="pollCat">Topic / Category</Label>
                <Select
                  id="pollCat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  {POLL_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="flex items-end pb-2">
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowMultiple}
                    onChange={(e) => setAllowMultiple(e.target.checked)}
                    className="h-4 w-4 accent-primary"
                  />
                  Allow multiple selections
                </label>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pollDesc">Description (optional)</Label>
              <Textarea
                id="pollDesc"
                placeholder="Add budget notes or context..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Choices</Label>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    setOptions((prev) => [...prev, { label: "", details: "" }])
                  }
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Choice
                </Button>
              </div>
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {options.map((opt, idx) => (
                  <div key={idx} className="flex items-start gap-2">
                    <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <Input
                        placeholder={`Option ${idx + 1}`}
                        value={opt.label}
                        onChange={(e) =>
                          setOptions((prev) =>
                            prev.map((o, i) =>
                              i === idx ? { ...o, label: e.target.value } : o
                            )
                          )
                        }
                        required={idx < 2}
                      />
                      <Input
                        placeholder="Details / price (optional)"
                        value={opt.details}
                        onChange={(e) =>
                          setOptions((prev) =>
                            prev.map((o, i) =>
                              i === idx ? { ...o, details: e.target.value } : o
                            )
                          )
                        }
                      />
                    </div>
                    {options.length > 2 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-10 w-9 text-muted-foreground hover:text-danger shrink-0"
                        onClick={() =>
                          setOptions((prev) => prev.filter((_, i) => i !== idx))
                        }
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <Button
              type="submit"
              className="w-full"
              disabled={createPoll.isPending}
            >
              {createPoll.isPending && (
                <Loader2 className="h-4 w-4 animate-spin" />
              )}
              {createPoll.isPending ? "Creating Poll..." : "Launch Poll"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmationDialog
        open={Boolean(deleteId)}
        onOpenChange={(open) => !open && setDeleteId(null)}
        title="Delete this poll?"
        description="All options and votes for this poll will be permanently removed."
        confirmLabel="Delete Poll"
        loading={deletePoll.isPending}
        onConfirm={() => {
          if (deleteId) deletePoll.mutate(deleteId);
        }}
      />
    </div>
  );
}
