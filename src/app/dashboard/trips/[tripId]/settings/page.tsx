"use client";

import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Archive,
  ArchiveRestore,
  Calendar,
  Compass,
  Loader2,
  MapPin,
  Plus,
  Save,
  ShieldAlert,
  Trash2,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { CURRENCY_META, toMajorUnits, toMinorUnits } from "@/lib/utils";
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
import { ConfirmationDialog } from "@/components/common/confirmation-dialog";
import { CoverImageUploader } from "@/components/trips/cover-image-uploader";
import { StatusBadge } from "@/components/common/status-badge";
import { Skeleton } from "@/components/ui/skeleton";

type SettingsSection = "general" | "schedule" | "budget" | "lifecycle";

export default function TripSettingsPage({
  params,
}: {
  params: Promise<{ tripId: string }>;
}) {
  const { tripId } = use(params);
  const router = useRouter();
  const queryClient = useQueryClient();
  const [section, setSection] = useState<SettingsSection>("general");
  const [deleteOpen, setDeleteOpen] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["trip-detail", tripId],
    queryFn: async () => {
      const res = await fetch(`/api/trips/${tripId}`);
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
  });

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [visibility, setVisibility] = useState<"invite_only" | "private">(
    "invite_only"
  );
  const [primaryDestination, setPrimaryDestination] = useState("");
  const [extraDest, setExtraDest] = useState("");
  const [destinations, setDestinations] = useState<string[]>([]);
  const [coverImage, setCoverImage] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [timezone, setTimezone] = useState("Asia/Kolkata");
  const [currency, setCurrency] = useState("INR");
  const [budget, setBudget] = useState("0");

  useEffect(() => {
    if (data?.trip) {
      setName(data.trip.name);
      setDescription(data.trip.description || "");
      setVisibility(data.trip.visibility || "invite_only");
      setPrimaryDestination(data.trip.primaryDestination);
      setCoverImage(data.trip.coverImage || "");
      setStartDate(new Date(data.trip.startDate).toISOString().slice(0, 10));
      setEndDate(new Date(data.trip.endDate).toISOString().slice(0, 10));
      setTimezone(data.trip.timezone || "Asia/Kolkata");
      setCurrency(data.trip.currency);
      setBudget(
        String(
          toMajorUnits(data.trip.estimatedBudgetMinor, data.trip.currency)
        )
      );
      const destNames = (data.destinations ?? []).map(
        (d: { name: string }) => d.name
      );
      setDestinations(
        destNames.length > 0 ? destNames : [data.trip.primaryDestination]
      );
    }
  }, [data]);

  const updateTrip = useMutation({
    mutationFn: async (payload: Record<string, unknown>) => {
      const res = await fetch(`/api/trips/${tripId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Update failed");
      return json;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["trip-detail", tripId] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-trips"] });
      toast.success("Trip updated!");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteTrip = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/trips/${tripId}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete trip");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["dashboard-trips"] });
      toast.success("Trip deleted");
      router.push("/dashboard");
    },
  });

  if (isLoading) return <Skeleton className="h-96 w-full max-w-3xl" />;

  const canEdit = data?.myRole === "owner" || data?.myRole === "admin";
  const isOwner = data?.myRole === "owner";
  const isArchived = data?.trip?.computedStatus === "archived";

  if (!canEdit && data) {
    return (
      <Card className="max-w-xl">
        <CardHeader>
          <CardTitle>Trip Settings</CardTitle>
          <CardDescription>
            Only trip Owners and Admins can modify trip settings.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  function handleSaveAll(e: React.FormEvent) {
    e.preventDefault();
    if (new Date(endDate) < new Date(startDate)) {
      toast.error("End date must be on or after start date");
      return;
    }
    const uniqueDests = Array.from(
      new Set([primaryDestination.trim(), ...destinations].filter(Boolean))
    );
    updateTrip.mutate({
      name: name.trim(),
      description: description.trim() || null,
      visibility,
      primaryDestination: primaryDestination.trim(),
      coverImage: coverImage.trim() || null,
      startDate,
      endDate,
      timezone,
      currency,
      estimatedBudgetMinor: toMinorUnits(budget || "0", currency),
      destinations: uniqueDests,
    });
  }

  const SECTIONS = [
    { id: "general", label: "General & Cover", icon: Compass },
    { id: "schedule", label: "Dates & Destinations", icon: Calendar },
    { id: "budget", label: "Budget & Currency", icon: Wallet },
    { id: "lifecycle", label: "Lifecycle", icon: ShieldAlert },
  ] as const;

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Manage Trip</h1>
          <p className="text-sm text-muted-foreground">
            Customize your trip cover, destinations, schedule, and budget.
          </p>
        </div>
        {data?.trip?.computedStatus && (
          <StatusBadge status={data.trip.computedStatus} />
        )}
      </div>

      {/* Section Tabs */}
      <div className="flex gap-1.5 overflow-x-auto rounded-2xl border border-border bg-surface p-1.5">
        {SECTIONS.map((s) => {
          const Icon = s.icon;
          const active = section === s.id;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => setSection(s.id)}
              className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-medium whitespace-nowrap transition-colors cursor-pointer ${
                active
                  ? "bg-primary text-white shadow-xs"
                  : "text-muted-foreground hover:bg-surface-muted hover:text-foreground"
              }`}
            >
              <Icon className="h-4 w-4" />
              {s.label}
            </button>
          );
        })}
      </div>

      <form onSubmit={handleSaveAll} className="space-y-6">
        {section === "general" && (
          <Card>
            <CardHeader>
              <CardTitle>General & Cover Image</CardTitle>
              <CardDescription>
                Upload a custom cover photo or choose a curated preset.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <CoverImageUploader
                value={coverImage}
                onChange={setCoverImage}
                previewTitle={name}
                previewDestination={primaryDestination}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="editName">Trip Name</Label>
                  <Input
                    id="editName"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="editVisibility">Visibility</Label>
                  <Select
                    id="editVisibility"
                    value={visibility}
                    onChange={(e) =>
                      setVisibility(e.target.value as "invite_only" | "private")
                    }
                  >
                    <option value="invite_only">Invite Only</option>
                    <option value="private">Private (Approval Required)</option>
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="editDesc">Description</Label>
                <Textarea
                  id="editDesc"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>

              <Button type="submit" disabled={updateTrip.isPending}>
                {updateTrip.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                Save Changes
              </Button>
            </CardContent>
          </Card>
        )}

        {section === "schedule" && (
          <Card>
            <CardHeader>
              <CardTitle>Dates & Destinations</CardTitle>
              <CardDescription>
                Update travel dates, timezone, and trip stops.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label>Start Date</Label>
                  <Input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>End Date</Label>
                  <Input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label>Primary Destination</Label>
                  <Input
                    value={primaryDestination}
                    onChange={(e) => setPrimaryDestination(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Trip Timezone</Label>
                  <Select
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                  >
                    <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
                    <option value="UTC">UTC</option>
                    <option value="America/New_York">America/New_York</option>
                    <option value="Europe/London">Europe/London</option>
                    <option value="Asia/Tokyo">Asia/Tokyo</option>
                    <option value="Asia/Singapore">Asia/Singapore</option>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Destinations</Label>
                <div className="flex gap-2">
                  <Input
                    placeholder="Add another destination..."
                    value={extraDest}
                    onChange={(e) => setExtraDest(e.target.value)}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      if (extraDest.trim()) {
                        setDestinations((prev) => [
                          ...prev,
                          extraDest.trim(),
                        ]);
                        setExtraDest("");
                      }
                    }}
                  >
                    <Plus className="h-4 w-4" />
                    Add
                  </Button>
                </div>
                {destinations.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {destinations.map((d, i) => (
                      <span
                        key={i}
                        className="inline-flex items-center gap-1.5 rounded-full bg-surface-muted border border-border px-3 py-1 text-xs font-medium"
                      >
                        <MapPin className="h-3 w-3 text-primary" />
                        {d}
                        <button
                          type="button"
                          onClick={() =>
                            setDestinations((prev) =>
                              prev.filter((_, idx) => idx !== i)
                            )
                          }
                          className="text-muted-foreground hover:text-danger cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <Button type="submit" disabled={updateTrip.isPending}>
                {updateTrip.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                Save Schedule
              </Button>
            </CardContent>
          </Card>
        )}

        {section === "budget" && (
          <Card>
            <CardHeader>
              <CardTitle>Budget & Currency</CardTitle>
              <CardDescription>
                Adjust the trip currency and overall estimated budget.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label>Currency</Label>
                  <Select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                  >
                    {Object.keys(CURRENCY_META).map((c) => (
                      <option key={c} value={c}>
                        {c} ({CURRENCY_META[c].symbol})
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Estimated Budget</Label>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    value={budget}
                    onChange={(e) => setBudget(e.target.value)}
                  />
                </div>
              </div>

              <Button type="submit" disabled={updateTrip.isPending}>
                {updateTrip.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                Save Budget
              </Button>
            </CardContent>
          </Card>
        )}
      </form>

      {section === "lifecycle" && (
        <Card>
          <CardHeader>
            <CardTitle>Trip Lifecycle</CardTitle>
            <CardDescription>
              Archive completed trips or permanently delete this trip.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            <Button
              variant="outline"
              disabled={updateTrip.isPending}
              onClick={() => updateTrip.mutate({ archive: !isArchived })}
            >
              {updateTrip.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : isArchived ? (
                <>
                  <ArchiveRestore className="h-4 w-4" />
                  Restore Trip
                </>
              ) : (
                <>
                  <Archive className="h-4 w-4" />
                  Archive Trip
                </>
              )}
            </Button>
            {isOwner && (
              <Button variant="destructive" onClick={() => setDeleteOpen(true)}>
                <Trash2 className="h-4 w-4" />
                Delete Trip
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      <ConfirmationDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete this trip permanently?"
        description="All itinerary items, expenses, settlements, documents, and messages in this trip will be deleted."
        confirmLabel="Delete Trip"
        loading={deleteTrip.isPending}
        onConfirm={() => deleteTrip.mutate()}
      />
    </div>
  );
}
