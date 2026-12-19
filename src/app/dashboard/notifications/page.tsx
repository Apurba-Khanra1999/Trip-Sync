"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowUpRight,
  BarChart3,
  Bell,
  BellOff,
  Calendar,
  Check,
  CheckCheck,
  ClipboardList,
  Compass,
  FileText,
  HandCoins,
  Loader2,
  Mail,
  MailOpen,
  MessageSquare,
  Receipt,
  RefreshCw,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/common/empty-state";
import { ConfirmationDialog } from "@/components/common/confirmation-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

interface NotificationItem {
  id: string;
  tripId: string | null;
  tripName: string | null;
  type: string;
  title: string;
  body: string;
  linkUrl: string | null;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
}

interface NotificationPrefs {
  emailInvitations: boolean;
  emailExpenses: boolean;
  emailSettlements: boolean;
  inAppMessages: boolean;
  inAppItinerary: boolean;
  pushEnabled: boolean;
}

type CategoryFilter =
  | "all"
  | "expenses"
  | "settlements"
  | "chat"
  | "itinerary"
  | "tasks"
  | "polls"
  | "trips";

const CATEGORY_FILTERS: Array<{
  id: CategoryFilter;
  label: string;
  icon: typeof Bell;
}> = [
  { id: "all", label: "All Types", icon: Sparkles },
  { id: "expenses", label: "Expenses", icon: Receipt },
  { id: "settlements", label: "Settlements", icon: HandCoins },
  { id: "chat", label: "Chat", icon: MessageSquare },
  { id: "itinerary", label: "Itinerary", icon: Calendar },
  { id: "tasks", label: "Tasks", icon: ClipboardList },
  { id: "polls", label: "Polls", icon: BarChart3 },
  { id: "trips", label: "Trips & Vault", icon: Compass },
];

function getCategoryGroup(type: string): CategoryFilter {
  if (type.includes("expense")) return "expenses";
  if (type.includes("settlement")) return "settlements";
  if (type.includes("chat") || type.includes("message")) return "chat";
  if (type.includes("itinerary")) return "itinerary";
  if (type.includes("responsibility") || type.includes("task")) return "tasks";
  if (type.includes("poll")) return "polls";
  return "trips";
}

function getTypeMeta(type: string) {
  const group = getCategoryGroup(type);
  if (type.includes("emergency") || type.includes("vault")) {
    return {
      icon: ShieldAlert,
      badge: "bg-rose-50 text-rose-600",
      label: "Emergency Vault",
    };
  }
  if (type.includes("document")) {
    return {
      icon: FileText,
      badge: "bg-teal-50 text-teal-600",
      label: "Documents",
    };
  }
  if (type.includes("join") || type.includes("member")) {
    return {
      icon: Users,
      badge: "bg-indigo-50 text-indigo-600",
      label: "Members",
    };
  }
  switch (group) {
    case "expenses":
      return {
        icon: Receipt,
        badge: "bg-amber-50 text-amber-600",
        label: "Expense",
      };
    case "settlements":
      return {
        icon: HandCoins,
        badge: "bg-emerald-50 text-emerald-600",
        label: "Settlement",
      };
    case "chat":
      return {
        icon: MessageSquare,
        badge: "bg-sky-50 text-sky-600",
        label: "Chat",
      };
    case "itinerary":
      return {
        icon: Calendar,
        badge: "bg-violet-50 text-violet-600",
        label: "Itinerary",
      };
    case "tasks":
      return {
        icon: ClipboardList,
        badge: "bg-indigo-50 text-indigo-600",
        label: "Task",
      };
    case "polls":
      return {
        icon: BarChart3,
        badge: "bg-fuchsia-50 text-fuchsia-600",
        label: "Poll",
      };
    default:
      return {
        icon: Compass,
        badge: "bg-slate-100 text-slate-600",
        label: "Trip Update",
      };
  }
}

function formatRelativeTime(iso: string) {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString();
}

function getTimeBucket(iso: string): "Today" | "Yesterday" | "This Week" | "Earlier" {
  const date = new Date(iso);
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfYesterday = new Date(startOfToday.getTime() - 86_400_000);
  const startOfWeek = new Date(startOfToday.getTime() - 6 * 86_400_000);

  if (date >= startOfToday) return "Today";
  if (date >= startOfYesterday) return "Yesterday";
  if (date >= startOfWeek) return "This Week";
  return "Earlier";
}

export default function NotificationsPage() {
  const queryClient = useQueryClient();

  const [statusFilter, setStatusFilter] = useState<"all" | "unread" | "read">("all");
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("all");
  const [tripFilter, setTripFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);

  const { data, isLoading, isFetching, refetch } = useQuery<{
    notifications: NotificationItem[];
    unreadCount: number;
    totalCount: number;
  }>({
    queryKey: ["notifications"],
    queryFn: async () => {
      const res = await fetch("/api/notifications");
      if (!res.ok) throw new Error("Failed to load notifications");
      return res.json();
    },
    refetchInterval: 15_000,
    refetchOnWindowFocus: true,
  });

  const { data: prefsData, isLoading: prefsLoading } = useQuery<{
    preferences: NotificationPrefs;
  }>({
    queryKey: ["notification-preferences"],
    queryFn: async () => {
      const res = await fetch("/api/notification-preferences");
      if (!res.ok) throw new Error("Failed to load preferences");
      return res.json();
    },
    enabled: prefsOpen,
  });

  const toggleRead = useMutation({
    mutationFn: async (input: { id: string; isRead: boolean }) => {
      const res = await fetch(`/api/notifications/${input.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isRead: input.isRead }),
      });
      if (!res.ok) throw new Error("Failed to update notification");
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["notifications"] }),
  });

  const markAllRead = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/notifications", { method: "PATCH" });
      if (!res.ok) throw new Error("Failed to mark all read");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      toast.success("All notifications marked as read");
    },
  });

  const clearRead = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/notifications?scope=read", {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to clear read notifications");
    },
    onSuccess: () => {
      setClearConfirmOpen(false);
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      toast.success("Cleared read notifications");
    },
  });

  const removeNotif = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/notifications/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete notification");
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["notifications"] }),
  });

  const updatePref = useMutation({
    mutationFn: async (patch: Partial<NotificationPrefs>) => {
      const res = await fetch("/api/notification-preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (!res.ok) throw new Error("Failed to update preferences");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notification-preferences"] });
      toast.success("Notification preference saved");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const items = data?.notifications ?? [];
  const unreadCount = data?.unreadCount ?? 0;
  const readCount = items.filter((n) => n.isRead).length;

  const tripsList = useMemo(() => {
    const map = new Map<string, string>();
    for (const n of items) {
      if (n.tripId && n.tripName) {
        map.set(n.tripId, n.tripName);
      }
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((n) => {
      if (statusFilter === "unread" && n.isRead) return false;
      if (statusFilter === "read" && !n.isRead) return false;
      if (
        categoryFilter !== "all" &&
        getCategoryGroup(n.type) !== categoryFilter
      ) {
        return false;
      }
      if (tripFilter !== "all" && n.tripId !== tripFilter) return false;
      if (q) {
        const hay = `${n.title} ${n.body} ${n.tripName ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, statusFilter, categoryFilter, tripFilter, search]);

  const grouped = useMemo(() => {
    const buckets: Record<
      "Today" | "Yesterday" | "This Week" | "Earlier",
      NotificationItem[]
    > = {
      Today: [],
      Yesterday: [],
      "This Week": [],
      Earlier: [],
    };
    for (const item of filteredItems) {
      buckets[getTimeBucket(item.createdAt)].push(item);
    }
    return (
      Object.entries(buckets) as Array<
        [keyof typeof buckets, NotificationItem[]]
      >
    ).filter(([, list]) => list.length > 0);
  }, [filteredItems]);

  if (isLoading) {
    return (
      <div className="space-y-4 max-w-4xl">
        <Skeleton className="h-12 w-64" />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  }

  return (
    <div className="max-w-4xl space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Notifications
            </h1>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200/70 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Live Sync
            </span>
          </div>
          <p className="text-sm text-muted-foreground">
            Real-time alerts for trip invitations, expenses, settlements, polls, tasks, and chat.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            disabled={isFetching}
            title="Refresh notifications"
          >
            <RefreshCw
              className={cn("h-3.5 w-3.5", isFetching && "animate-spin")}
            />
            Refresh
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPrefsOpen(true)}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Preferences
          </Button>
          {unreadCount > 0 && (
            <Button
              size="sm"
              onClick={() => markAllRead.mutate()}
              disabled={markAllRead.isPending}
            >
              {markAllRead.isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <CheckCheck className="h-3.5 w-3.5" />
              )}
              Mark all read
            </Button>
          )}
          {readCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="text-muted-foreground hover:text-danger"
              onClick={() => setClearConfirmOpen(true)}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear read
            </Button>
          )}
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <Card
          interactive
          onClick={() =>
            setStatusFilter(statusFilter === "unread" ? "all" : "unread")
          }
          className={cn(
            "shadow-xs",
            statusFilter === "unread" && "ring-1 ring-primary/30 border-primary/30"
          )}
        >
          <CardContent className="p-4 flex items-center gap-3.5">
            <div className="h-10 w-10 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <Bell className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                Unread Alerts
              </p>
              <p className="text-xl font-bold tabular-nums">{unreadCount}</p>
            </div>
          </CardContent>
        </Card>
        <Card
          interactive
          onClick={() => setStatusFilter("all")}
          className={cn(
            "shadow-xs",
            statusFilter === "all" && "ring-1 ring-primary/20"
          )}
        >
          <CardContent className="p-4 flex items-center gap-3.5">
            <div className="h-10 w-10 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <CheckCheck className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                Total Received
              </p>
              <p className="text-xl font-bold tabular-nums">
                {data?.totalCount ?? items.length}
              </p>
            </div>
          </CardContent>
        </Card>
        <Card className="shadow-xs">
          <CardContent className="p-4 flex items-center gap-3.5">
            <div className="h-10 w-10 rounded-2xl bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
              <Compass className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                Active Trips
              </p>
              <p className="text-xl font-bold tabular-nums">
                {tripsList.length}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Search & Filter Controls */}
      <Card className="border-black/[0.06] shadow-xs">
        <CardContent className="p-4 space-y-3.5">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search notifications, trips, or details..."
                className="pl-9"
              />
            </div>
            {tripsList.length > 0 && (
              <Select
                value={tripFilter}
                onChange={(e) => setTripFilter(e.target.value)}
                className="sm:w-52"
              >
                <option value="all">All Trips</option>
                {tripsList.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </Select>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Status segmented control */}
            <div className="inline-flex rounded-full bg-surface-muted p-1">
              {(
                [
                  ["all", `All (${items.length})`],
                  ["unread", `Unread (${unreadCount})`],
                  ["read", `Read (${readCount})`],
                ] as const
              ).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setStatusFilter(k)}
                  className={cn(
                    "px-3.5 py-1 rounded-full text-xs font-medium transition-all cursor-pointer",
                    statusFilter === k
                      ? "bg-surface text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Category filter pills */}
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {CATEGORY_FILTERS.map((cat) => {
              const Icon = cat.icon;
              const active = categoryFilter === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoryFilter(cat.id)}
                  className={cn(
                    "inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all cursor-pointer",
                    active
                      ? "bg-primary text-white shadow-xs"
                      : "bg-surface border border-black/[0.06] text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {cat.label}
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Grouped Notifications List */}
      {grouped.length === 0 ? (
        <EmptyState
          icon={items.length === 0 ? Bell : BellOff}
          title={
            items.length === 0
              ? "You're all caught up!"
              : "No matching notifications"
          }
          description={
            items.length === 0
              ? "When teammates invite you, add expenses, assign tasks, or send messages, alerts appear here."
              : "Try clearing your search or switching filters."
          }
          action={
            items.length > 0 ? (
              <Button
                variant="outline"
                onClick={() => {
                  setStatusFilter("all");
                  setCategoryFilter("all");
                  setTripFilter("all");
                  setSearch("");
                }}
              >
                Reset Filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-6">
          {grouped.map(([bucket, list]) => (
            <section key={bucket} className="space-y-2.5">
              <div className="flex items-center justify-between px-1">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {bucket}
                </h2>
                <span className="text-xs text-muted-foreground">
                  {list.length} {list.length === 1 ? "alert" : "alerts"}
                </span>
              </div>

              <div className="space-y-2.5">
                {list.map((n) => {
                  const meta = getTypeMeta(n.type);
                  const TypeIcon = meta.icon;

                  return (
                    <Card
                      key={n.id}
                      className={cn(
                        "group transition-all hover:shadow-md",
                        !n.isRead
                          ? "border-primary/30 bg-primary/[0.03]"
                          : "border-black/[0.06]"
                      )}
                    >
                      <CardContent className="flex items-start gap-3.5 p-4">
                        <div
                          className={cn(
                            "h-10 w-10 rounded-2xl flex items-center justify-center shrink-0 mt-0.5",
                            meta.badge
                          )}
                        >
                          <TypeIcon className="h-4.5 w-4.5" />
                        </div>

                        <div className="flex-1 min-w-0 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            {!n.isRead && (
                              <span
                                className="h-2 w-2 rounded-full bg-primary shrink-0"
                                title="Unread"
                              />
                            )}
                            <p className="text-sm font-semibold text-foreground leading-snug">
                              {n.title}
                            </p>
                            <Badge variant="secondary" className="text-[10px]">
                              {meta.label}
                            </Badge>
                            {n.tripName && (
                              <Badge variant="outline" className="text-[10px]">
                                {n.tripName}
                              </Badge>
                            )}
                          </div>

                          <p className="text-sm text-muted-foreground leading-relaxed">
                            {n.body}
                          </p>

                          <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-muted-foreground">
                            <span title={new Date(n.createdAt).toLocaleString()}>
                              {formatRelativeTime(n.createdAt)}
                            </span>
                            {n.linkUrl && (
                              <Link
                                href={n.linkUrl}
                                onClick={() => {
                                  if (!n.isRead) {
                                    toggleRead.mutate({
                                      id: n.id,
                                      isRead: true,
                                    });
                                  }
                                }}
                                className="inline-flex items-center gap-1 text-primary font-medium hover:underline"
                              >
                                Open
                                <ArrowUpRight className="h-3.5 w-3.5" />
                              </Link>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-primary"
                            onClick={() =>
                              toggleRead.mutate({
                                id: n.id,
                                isRead: !n.isRead,
                              })
                            }
                            title={n.isRead ? "Mark as unread" : "Mark as read"}
                          >
                            {n.isRead ? (
                              <Mail className="h-4 w-4" />
                            ) : (
                              <MailOpen className="h-4 w-4 text-primary" />
                            )}
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-danger"
                            onClick={() => removeNotif.mutate(n.id)}
                            title="Delete notification"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Notification Preferences Dialog */}
      <Dialog open={prefsOpen} onOpenChange={setPrefsOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Notification Preferences</DialogTitle>
            <DialogDescription>
              Control which in-app and email alerts you receive across TripSync.
            </DialogDescription>
          </DialogHeader>
          {prefsLoading || !prefsData?.preferences ? (
            <div className="space-y-2.5 py-2">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : (
            <div className="space-y-2.5 pt-1">
              {(
                [
                  {
                    key: "inAppMessages",
                    label: "Group Chat Messages",
                    desc: "In-app alerts when teammates post in trip chat",
                  },
                  {
                    key: "inAppItinerary",
                    label: "Itinerary Updates",
                    desc: "In-app alerts when activities are added or changed",
                  },
                  {
                    key: "emailInvitations",
                    label: "Trip Invitations",
                    desc: "Email alerts for invitations and join approvals",
                  },
                  {
                    key: "emailExpenses",
                    label: "New & Updated Expenses",
                    desc: "Email summaries when shared expenses are logged",
                  },
                  {
                    key: "emailSettlements",
                    label: "Settlement Requests",
                    desc: "Email alerts for payment requests & confirmations",
                  },
                ] as const
              ).map((item) => {
                const enabled = prefsData.preferences[item.key];
                return (
                  <button
                    key={item.key}
                    type="button"
                    disabled={updatePref.isPending}
                    onClick={() =>
                      updatePref.mutate({ [item.key]: !enabled })
                    }
                    className="w-full flex items-center justify-between gap-3 rounded-2xl border border-border bg-surface p-3.5 text-left hover:bg-surface-muted/50 transition-colors cursor-pointer"
                  >
                    <div>
                      <p className="text-sm font-medium text-foreground">
                        {item.label}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {item.desc}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "h-6 w-11 rounded-full p-0.5 transition-colors flex items-center shrink-0",
                        enabled ? "bg-primary justify-end" : "bg-slate-200 justify-start"
                      )}
                    >
                      <span className="h-5 w-5 rounded-full bg-white shadow-xs flex items-center justify-center">
                        {enabled && <Check className="h-3 w-3 text-primary" />}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmationDialog
        open={clearConfirmOpen}
        onOpenChange={setClearConfirmOpen}
        title="Clear all read notifications?"
        description="Unread notifications will remain in your inbox."
        confirmLabel="Clear Read"
        loading={clearRead.isPending}
        onConfirm={() => clearRead.mutate()}
      />
    </div>
  );
}
