"use client";

import { use, useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  CalendarDays,
  Camera,
  Car,
  CheckCircle2,
  Circle,
  Clock,
  ExternalLink,
  GripVertical,
  Hotel,
  List,
  Loader2,
  Map as MapIcon,
  MapPin,
  Mountain,
  Pencil,
  Plus,
  ShoppingBag,
  Sparkles,
  Ticket,
  Trash2,
  Utensils,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { formatMoney, toMajorUnits, toMinorUnits } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/common/empty-state";
import { Skeleton } from "@/components/ui/skeleton";

const CATEGORY_META = {
  transportation: {
    label: "Transportation",
    icon: Car,
    badgeBg: "bg-sky-50 text-sky-600 ring-sky-500/20",
    dotBg: "bg-sky-500",
    tint: "hover:border-sky-200",
  },
  accommodation: {
    label: "Accommodation",
    icon: Hotel,
    badgeBg: "bg-indigo-50 text-indigo-600 ring-indigo-500/20",
    dotBg: "bg-indigo-500",
    tint: "hover:border-indigo-200",
  },
  food: {
    label: "Food & Dining",
    icon: Utensils,
    badgeBg: "bg-amber-50 text-amber-600 ring-amber-500/20",
    dotBg: "bg-amber-500",
    tint: "hover:border-amber-200",
  },
  sightseeing: {
    label: "Sightseeing",
    icon: Camera,
    badgeBg: "bg-emerald-50 text-emerald-600 ring-emerald-500/20",
    dotBg: "bg-emerald-500",
    tint: "hover:border-emerald-200",
  },
  adventure: {
    label: "Adventure",
    icon: Mountain,
    badgeBg: "bg-rose-50 text-rose-600 ring-rose-500/20",
    dotBg: "bg-rose-500",
    tint: "hover:border-rose-200",
  },
  shopping: {
    label: "Shopping",
    icon: ShoppingBag,
    badgeBg: "bg-pink-50 text-pink-600 ring-pink-500/20",
    dotBg: "bg-pink-500",
    tint: "hover:border-pink-200",
  },
  entertainment: {
    label: "Entertainment",
    icon: Ticket,
    badgeBg: "bg-violet-50 text-violet-600 ring-violet-500/20",
    dotBg: "bg-violet-500",
    tint: "hover:border-violet-200",
  },
  other: {
    label: "Other",
    icon: Sparkles,
    badgeBg: "bg-slate-100 text-slate-600 ring-slate-500/20",
    dotBg: "bg-slate-500",
    tint: "hover:border-slate-300",
  },
} as const;

type CategoryKey = keyof typeof CATEGORY_META;

interface ItineraryDay {
  id: string;
  dayNumber: number;
  date: string;
  title: string;
}

interface ItineraryItem {
  id: string;
  dayId: string;
  title: string;
  description: string | null;
  location: string | null;
  startTime: string | null;
  endTime: string | null;
  estimatedCostMinor: number;
  category: string;
  notes: string | null;
  bookingConfirmation: string | null;
  isCompleted: boolean;
  sortOrder: number;
}

export default function ItineraryPage({
  params,
}: {
  params: Promise<{ tripId: string }>;
}) {
  const { tripId } = use(params);
  const queryClient = useQueryClient();
  const [viewMode, setViewMode] = useState<"timeline" | "list" | "map">(
    "timeline"
  );
  const [dayFilter, setDayFilter] = useState<string>("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ItineraryItem | null>(null);
  const [selectedDayId, setSelectedDayId] = useState("");
  const [draggedId, setDraggedId] = useState<string | null>(null);

  // Form state
  const [title, setTitle] = useState("");
  const [location, setLocation] = useState("");
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("11:00");
  const [category, setCategory] = useState<CategoryKey>("sightseeing");
  const [cost, setCost] = useState("0");
  const [booking, setBooking] = useState("");
  const [notes, setNotes] = useState("");

  const { data: tripData } = useQuery({
    queryKey: ["trip-detail", tripId],
    queryFn: async () => {
      const res = await fetch(`/api/trips/${tripId}`);
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
  });

  const { data, isLoading } = useQuery<{
    days: ItineraryDay[];
    items: ItineraryItem[];
  }>({
    queryKey: ["itinerary", tripId],
    queryFn: async () => {
      const res = await fetch(`/api/trips/${tripId}/itinerary`);
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
  });

  const canEdit =
    tripData?.myRole === "owner" ||
    tripData?.myRole === "admin" ||
    tripData?.myRole === "editor";
  const currency = tripData?.trip?.currency || "INR";

  function openAddModal(dayId: string) {
    setEditingItem(null);
    setSelectedDayId(dayId);
    setTitle("");
    setLocation("");
    setStartTime("09:00");
    setEndTime("11:00");
    setCategory("sightseeing");
    setCost("0");
    setBooking("");
    setNotes("");
    setDialogOpen(true);
  }

  function openEditModal(item: ItineraryItem) {
    setEditingItem(item);
    setSelectedDayId(item.dayId);
    setTitle(item.title);
    setLocation(item.location || "");
    setStartTime(item.startTime || "09:00");
    setEndTime(item.endTime || "11:00");
    setCategory(
      (item.category in CATEGORY_META
        ? item.category
        : "other") as CategoryKey
    );
    setCost(String(toMajorUnits(item.estimatedCostMinor, currency)));
    setBooking(item.bookingConfirmation || "");
    setNotes(item.notes || "");
    setDialogOpen(true);
  }

  const saveItem = useMutation({
    mutationFn: async () => {
      const payload = {
        dayId: selectedDayId,
        title: title.trim(),
        location: location.trim() || undefined,
        startTime: startTime || undefined,
        endTime: endTime || undefined,
        category,
        estimatedCostMinor: toMinorUnits(cost || "0", currency),
        bookingConfirmation: booking.trim() || undefined,
        notes: notes.trim() || undefined,
      };

      if (editingItem) {
        const res = await fetch(
          `/api/trips/${tripId}/itinerary/${editingItem.id}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          }
        );
        if (!res.ok) throw new Error("Failed to update activity");
      } else {
        const res = await fetch(`/api/trips/${tripId}/itinerary`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "add_item", ...payload }),
        });
        if (!res.ok) throw new Error("Failed to add activity");
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["itinerary", tripId] });
      setDialogOpen(false);
      setEditingItem(null);
      toast.success(editingItem ? "Activity updated!" : "Activity added!");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const addDay = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/trips/${tripId}/itinerary`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "add_day" }),
      });
      if (!res.ok) throw new Error("Failed");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["itinerary", tripId] });
      toast.success("New day added");
    },
  });

  const toggleComplete = useMutation({
    mutationFn: async (input: { itemId: string; isCompleted: boolean }) => {
      await fetch(`/api/trips/${tripId}/itinerary/${input.itemId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isCompleted: input.isCompleted }),
      });
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["itinerary", tripId] }),
  });

  const deleteItem = useMutation({
    mutationFn: async (itemId: string) => {
      await fetch(`/api/trips/${tripId}/itinerary/${itemId}`, {
        method: "DELETE",
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["itinerary", tripId] });
      toast.success("Activity removed");
    },
  });

  const reorderMutation = useMutation({
    mutationFn: async (
      updates: Array<{ id: string; dayId: string; sortOrder: number }>
    ) => {
      await fetch(`/api/trips/${tripId}/itinerary`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: updates }),
      });
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["itinerary", tripId] }),
  });

  function handleDropOnDay(targetDayId: string) {
    if (!draggedId || !data?.items) return;
    const dayItems = data.items.filter(
      (i) => i.dayId === targetDayId && i.id !== draggedId
    );
    const updates = [
      ...dayItems.map((item, idx) => ({
        id: item.id,
        dayId: targetDayId,
        sortOrder: idx,
      })),
      { id: draggedId, dayId: targetDayId, sortOrder: dayItems.length },
    ];
    setDraggedId(null);
    reorderMutation.mutate(updates);
  }

  const days = data?.days ?? [];
  const items = data?.items ?? [];
  const visibleDays = useMemo(
    () =>
      dayFilter === "all" ? days : days.filter((d) => d.id === dayFilter),
    [days, dayFilter]
  );

  const completedCount = items.filter((i) => i.isCompleted).length;
  const completionPct =
    items.length > 0 ? Math.round((completedCount / items.length) * 100) : 0;
  const totalEstimatedCost = items.reduce(
    (sum, i) => sum + i.estimatedCostMinor,
    0
  );

  if (isLoading) return <Skeleton className="h-96 w-full" />;

  const mapsKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;

  function renderActivityTile(
    item: ItineraryItem,
    timelineOpts?: { isLast: boolean }
  ) {
    const meta =
      CATEGORY_META[
        (item.category in CATEGORY_META
          ? item.category
          : "other") as CategoryKey
      ];
    const CatIcon = meta.icon;

    const cardContent = (
      <div
        draggable={canEdit}
        onDragStart={() => setDraggedId(item.id)}
        className={`group flex-1 min-w-0 rounded-3xl border border-black/[0.06] bg-surface p-4 sm:p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03),0_8px_24px_-12px_rgba(15,23,42,0.08)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg ${
          meta.tint
        } ${item.isCompleted ? "opacity-75 bg-surface-muted/40" : ""}`}
      >

        <div className="flex items-start gap-3.5">
          {/* Category Icon Tile */}
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ring-1 ${meta.badgeBg}`}
          >
            <CatIcon className="h-5 w-5" />
          </div>

          <div className="flex-1 min-w-0 space-y-2">
            {/* Top Row: Time + Category + Actions */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {item.startTime && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary tabular-nums">
                    <Clock className="h-3 w-3" />
                    {item.startTime}
                    {item.endTime ? ` – ${item.endTime}` : ""}
                  </span>
                )}
                <Badge variant="secondary" className="text-[11px]">
                  {meta.label}
                </Badge>
              </div>

              <div className="flex items-center gap-1">
                {canEdit && (
                  <GripVertical className="h-4 w-4 text-muted-foreground/60 cursor-grab hidden sm:block" />
                )}
                <button
                  type="button"
                  onClick={() =>
                    canEdit &&
                    toggleComplete.mutate({
                      itemId: item.id,
                      isCompleted: !item.isCompleted,
                    })
                  }
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                    item.isCompleted
                      ? "bg-success/15 text-success"
                      : "bg-surface-muted text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {item.isCompleted ? (
                    <>
                      <CheckCircle2 className="h-3 w-3" />
                      Done
                    </>
                  ) : (
                    <>
                      <Circle className="h-3 w-3" />
                      Mark done
                    </>
                  )}
                </button>

                {canEdit && (
                  <>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-muted-foreground hover:text-primary"
                      title="Edit activity"
                      onClick={() => openEditModal(item)}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-muted-foreground hover:text-danger"
                      title="Delete activity"
                      onClick={() => deleteItem.mutate(item.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </>
                )}
              </div>
            </div>

            {/* Title & Notes */}
            <div>
              <h4
                className={`text-base font-semibold tracking-tight ${
                  item.isCompleted
                    ? "line-through text-muted-foreground"
                    : "text-foreground"
                }`}
              >
                {item.title}
              </h4>
              {item.notes && (
                <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
                  {item.notes}
                </p>
              )}
            </div>

            {/* Footer Metadata Chips */}
            {(item.location ||
              item.estimatedCostMinor > 0 ||
              item.bookingConfirmation) && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {item.location && (
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                      item.location
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-full bg-surface-muted/80 hover:bg-primary/10 px-2.5 py-1 text-[11px] font-medium text-foreground hover:text-primary transition-colors"
                  >
                    <MapPin className="h-3 w-3 text-primary shrink-0" />
                    <span className="truncate max-w-[180px]">
                      {item.location}
                    </span>
                    <ExternalLink className="h-2.5 w-2.5 opacity-60" />
                  </a>
                )}
                {item.estimatedCostMinor > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 text-emerald-700 px-2.5 py-1 text-[11px] font-semibold tabular-nums">
                    <Wallet className="h-3 w-3" />
                    {formatMoney(item.estimatedCostMinor, currency)}
                  </span>
                )}
                {item.bookingConfirmation && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 text-indigo-700 px-2.5 py-1 text-[11px] font-medium">
                    <Ticket className="h-3 w-3" />
                    {item.bookingConfirmation}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    );

    if (!timelineOpts) {
      return <div key={item.id}>{cardContent}</div>;
    }

    return (
      <div key={item.id} className="flex items-stretch gap-3 sm:gap-4">
        {/* Left Bullseye Node + Dotted Vertical Connector */}
        <div className="flex flex-col items-center shrink-0 w-6 pt-5">
          <div className="flex h-5 w-5 items-center justify-center rounded-full border-2 border-foreground/85 bg-surface shadow-2xs shrink-0">
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                item.isCompleted ? "bg-success" : meta.dotBg
              }`}
            />
          </div>
          {!timelineOpts.isLast && (
            <div className="w-0 flex-1 border-l-2 border-dotted border-slate-300 my-1.5 min-h-[24px]" />
          )}
        </div>
        <div className="flex-1 min-w-0 pb-3.5">{cardContent}</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Trip Itinerary</h1>
          <p className="text-sm text-muted-foreground">
            Day-by-day schedule, bookings, and interactive map pins.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-full border border-black/[0.06] bg-surface p-1">
            {(
              [
                ["timeline", "Timeline", CalendarDays],
                ["list", "Grid", List],
                ["map", "Map", MapIcon],
              ] as const
            ).map(([mode, label, Icon]) => (
              <button
                key={mode}
                type="button"
                onClick={() => setViewMode(mode)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-all cursor-pointer ${
                  viewMode === mode
                    ? "bg-primary text-white shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>
          {canEdit && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => addDay.mutate()}
              disabled={addDay.isPending}
            >
              {addDay.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              Add Day
            </Button>
          )}
        </div>
      </div>

      {/* Bento Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Card>
          <CardContent className="p-4 sm:p-5 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span className="uppercase tracking-wider font-semibold text-[11px]">
                Trip Days
              </span>
              <CalendarDays className="h-4 w-4 text-primary" />
            </div>
            <p className="text-2xl font-bold tabular-nums">{days.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 sm:p-5 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span className="uppercase tracking-wider font-semibold text-[11px]">
                Activities
              </span>
              <MapPin className="h-4 w-4 text-indigo-500" />
            </div>
            <p className="text-2xl font-bold tabular-nums">{items.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 sm:p-5 space-y-2">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span className="uppercase tracking-wider font-semibold text-[11px]">
                Completed
              </span>
              <span className="font-semibold text-foreground tabular-nums">
                {completedCount}/{items.length}
              </span>
            </div>
            <Progress value={completionPct} indicatorClassName="bg-success" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 sm:p-5 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span className="uppercase tracking-wider font-semibold text-[11px]">
                Est. Cost
              </span>
              <Wallet className="h-4 w-4 text-warning" />
            </div>
            <p className="text-xl sm:text-2xl font-bold tabular-nums truncate">
              {formatMoney(totalEstimatedCost, currency)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Day Filter Pills */}
      {days.length > 0 && viewMode !== "map" && (
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
          <button
            type="button"
            onClick={() => setDayFilter("all")}
            className={`px-4 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all cursor-pointer ${
              dayFilter === "all"
                ? "bg-primary text-white shadow-xs"
                : "bg-surface border border-black/[0.06] text-muted-foreground hover:text-foreground"
            }`}
          >
            All Days ({days.length})
          </button>
          {days.map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => setDayFilter(d.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all cursor-pointer ${
                dayFilter === d.id
                  ? "bg-primary text-white shadow-xs"
                  : "bg-surface border border-black/[0.06] text-muted-foreground hover:text-foreground"
              }`}
            >
              Day {String(d.dayNumber).padStart(2, "0")}
            </button>
          ))}
        </div>
      )}

      {viewMode === "map" ? (
        <Card>
          <CardHeader>
            <CardTitle>Trip Locations</CardTitle>
            <CardDescription>
              All pinned itinerary spots with one-click external navigation
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {mapsKey && tripData?.trip?.primaryDestination && (
              <div className="overflow-hidden rounded-2xl border border-border aspect-video">
                <iframe
                  title="Trip Map"
                  className="w-full h-full border-0"
                  loading="lazy"
                  src={`https://www.google.com/maps/embed/v1/place?key=${mapsKey}&q=${encodeURIComponent(
                    tripData.trip.primaryDestination
                  )}`}
                />
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {items
                .filter((i) => i.location)
                .map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between rounded-2xl border border-black/[0.06] bg-surface p-4 shadow-2xs"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">
                        {item.title}
                      </p>
                      <p className="text-xs text-muted-foreground flex items-center gap-1 truncate mt-0.5">
                        <MapPin className="h-3 w-3 text-primary shrink-0" />
                        {item.location}
                      </p>
                    </div>
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                        item.location!
                      )}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <Button variant="outline" size="sm">
                        <ExternalLink className="h-3.5 w-3.5" />
                        Navigate
                      </Button>
                    </a>
                  </div>
                ))}
              {items.filter((i) => i.location).length === 0 && (
                <p className="text-sm text-muted-foreground col-span-2">
                  Add locations to your itinerary activities to see navigation
                  links here.
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      ) : days.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title="No itinerary days yet"
          description="Add your first day to start scheduling activities."
        />
      ) : (
        <div className="space-y-6">
          {visibleDays.map((day) => {
            const dayItems = items.filter((i) => i.dayId === day.id);
            return (
              <div
                key={day.id}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => canEdit && handleDropOnDay(day.id)}
                className="space-y-3"
              >
                {/* Day Header Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-black/[0.06] bg-surface px-4 py-3 shadow-2xs">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-primary text-white font-bold text-xs shadow-[0_4px_12px_rgba(79,70,229,0.28)]">
                      D{String(day.dayNumber).padStart(2, "0")}
                    </div>
                    <div>
                      <h2 className="text-base sm:text-lg font-semibold tracking-tight">
                        {day.title}
                      </h2>
                      <p className="text-xs text-muted-foreground">
                        {new Date(day.date).toLocaleDateString(undefined, {
                          weekday: "long",
                          month: "short",
                          day: "numeric",
                        })}{" "}
                        · {dayItems.length}{" "}
                        {dayItems.length === 1 ? "activity" : "activities"}
                      </p>
                    </div>
                  </div>
                  {canEdit && (
                    <Button size="sm" onClick={() => openAddModal(day.id)}>
                      <Plus className="h-4 w-4" />
                      Add Activity
                    </Button>
                  )}
                </div>

                {dayItems.length === 0 ? (
                  <div className="rounded-3xl border border-dashed border-border bg-surface/60 py-8 text-center text-sm text-muted-foreground">
                    No activities scheduled for this day yet.
                  </div>
                ) : viewMode === "timeline" ? (
                  <div className="pt-1">
                    {dayItems.map((item, idx) =>
                      renderActivityTile(item, {
                        isLast: idx === dayItems.length - 1,
                      })
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {dayItems.map((item) => renderActivityTile(item))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingItem ? "Edit Itinerary Activity" : "Add Itinerary Activity"}
            </DialogTitle>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveItem.mutate();
            }}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label>Activity Title</Label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Tiger Hill Sunrise"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Start Time</Label>
                <Input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>End Time</Label>
                <Input
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Category</Label>
                <Select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as CategoryKey)}
                >
                  {Object.entries(CATEGORY_META).map(([key, meta]) => (
                    <option key={key} value={key}>
                      {meta.label}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Estimated Cost ({currency})</Label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={cost}
                  onChange={(e) => setCost(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Location</Label>
              <Input
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Mall Road, Darjeeling"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Booking Reference (optional)</Label>
              <Input
                value={booking}
                onChange={(e) => setBooking(e.target.value)}
                placeholder="PNR / Confirmation #"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Notes</Label>
              <Textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Carry warm jackets..."
              />
            </div>
            <Button
              type="submit"
              className="w-full"
              disabled={saveItem.isPending}
            >
              {saveItem.isPending && (
                <Loader2 className="h-4 w-4 animate-spin" />
              )}
              {saveItem.isPending
                ? "Saving..."
                : editingItem
                  ? "Update Activity"
                  : "Save Activity"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
