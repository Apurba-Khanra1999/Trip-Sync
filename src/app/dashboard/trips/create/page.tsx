"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  Compass,
  Globe,
  Loader2,
  Mail,
  MapPin,
  Plus,
  Sparkles,
  Trash2,
  Users,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { CURRENCY_META, formatMoney, toMinorUnits } from "@/lib/utils";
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
import {
  COVER_PRESETS,
  CoverImageUploader,
} from "@/components/trips/cover-image-uploader";

const STEPS = [
  { label: "Basic Info", desc: "Name, cover & visibility", icon: Compass },
  { label: "Travel Details", desc: "Dates & destinations", icon: MapPin },
  { label: "Budget", desc: "Currency & estimate", icon: Wallet },
  { label: "Invitations", desc: "Invite your crew", icon: Users },
  { label: "Review & Create", desc: "Confirm & launch", icon: CheckCircle2 },
];

export default function CreateTripPage() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  // Step 1
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [coverImage, setCoverImage] = useState(COVER_PRESETS[0].url);
  const [visibility, setVisibility] = useState<"invite_only" | "private">(
    "invite_only"
  );

  // Step 2
  const [startDate, setStartDate] = useState(
    new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10)
  );
  const [endDate, setEndDate] = useState(
    new Date(Date.now() + 11 * 86_400_000).toISOString().slice(0, 10)
  );
  const [primaryDestination, setPrimaryDestination] = useState("");
  const [extraDest, setExtraDest] = useState("");
  const [additionalDestinations, setAdditionalDestinations] = useState<string[]>(
    []
  );
  const [timezone, setTimezone] = useState("Asia/Kolkata");

  // Step 3
  const [currency, setCurrency] = useState("INR");
  const [estimatedBudget, setEstimatedBudget] = useState("50000");

  // Step 4
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteEmails, setInviteEmails] = useState<string[]>([]);

  const tripDaysCount = useMemo(() => {
    const start = new Date(startDate).getTime();
    const end = new Date(endDate).getTime();
    if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) {
      return 1;
    }
    return Math.max(1, Math.round((end - start) / 86_400_000) + 1);
  }, [startDate, endDate]);

  function canAdvance(targetStep = step) {
    if (targetStep >= 0 && name.trim().length < 2) {
      toast.error("Please enter a trip name (at least 2 characters)");
      return false;
    }
    if (targetStep >= 1) {
      if (primaryDestination.trim().length < 2) {
        toast.error("Please enter a primary destination");
        return false;
      }
      if (new Date(endDate) < new Date(startDate)) {
        toast.error("End date must be on or after start date");
        return false;
      }
    }
    return true;
  }

  async function handleCreate() {
    setSubmitting(true);
    try {
      const res = await fetch("/api/trips", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim() || undefined,
          coverImage: coverImage.trim() || undefined,
          visibility,
          startDate,
          endDate,
          primaryDestination: primaryDestination.trim(),
          additionalDestinations,
          timezone,
          currency,
          estimatedBudgetMinor: toMinorUnits(estimatedBudget || "0", currency),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to create trip");

      toast.success(`Trip created! Invite code: ${json.invitationCode}`);
      router.push(`/dashboard/trips/${json.trip.id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create trip");
      setSubmitting(false);
    }
  }

  const progressPct = Math.round(((step + 1) / STEPS.length) * 100);
  const StepIcon = STEPS[step].icon;

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Create New Trip</h1>
          <p className="text-sm text-muted-foreground">
            Set up your trip details, cover photo, budget, and invite your crew.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 self-start rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
          <Sparkles className="h-3.5 w-3.5" />
          Step {step + 1} of {STEPS.length}
        </span>
      </div>

      {/* Enhanced Stepper */}
      <div className="rounded-2xl border border-border bg-surface p-4 space-y-3 shadow-xs">
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
          <div
            className="h-full rounded-full bg-primary transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <div className="grid grid-cols-5 gap-1.5">
          {STEPS.map((s, idx) => {
            const Icon = s.icon;
            const completed = idx < step;
            const active = idx === step;
            return (
              <button
                key={s.label}
                type="button"
                onClick={() => {
                  if (idx < step || (idx > step && canAdvance(step))) {
                    setStep(idx);
                  }
                }}
                className={`flex flex-col sm:flex-row items-center gap-1.5 sm:gap-2.5 rounded-xl px-2 py-2 text-left transition-all cursor-pointer ${
                  active
                    ? "bg-primary/10 text-primary ring-1 ring-primary/30"
                    : completed
                      ? "hover:bg-surface-muted text-foreground"
                      : "text-muted-foreground opacity-70"
                }`}
              >
                <div
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                    completed
                      ? "bg-success text-white"
                      : active
                        ? "bg-primary text-white"
                        : "bg-surface-muted text-muted-foreground"
                  }`}
                >
                  {completed ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    <Icon className="h-3.5 w-3.5" />
                  )}
                </div>
                <div className="hidden md:block min-w-0">
                  <p className="text-xs font-semibold truncate">{s.label}</p>
                  <p className="text-[10px] text-muted-foreground truncate">
                    {s.desc}
                  </p>
                </div>
                <span className="text-[10px] font-medium md:hidden truncate max-w-full">
                  {s.label.split(" ")[0]}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <Card>
        <CardHeader className="border-b border-border pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <StepIcon className="h-5 w-5" />
            </div>
            <div>
              <CardTitle>{STEPS[step].label}</CardTitle>
              <CardDescription>{STEPS[step].desc}</CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent className="pt-6 space-y-5">
          {step === 0 && (
            <>
              <CoverImageUploader
                value={coverImage}
                onChange={setCoverImage}
                previewTitle={name}
                previewDestination={primaryDestination}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="tripName">Trip Name</Label>
                  <Input
                    id="tripName"
                    placeholder="Darjeeling Winter Escape"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="visibility">Visibility</Label>
                  <Select
                    id="visibility"
                    value={visibility}
                    onChange={(e) =>
                      setVisibility(e.target.value as "invite_only" | "private")
                    }
                  >
                    <option value="invite_only">
                      Invite Only (Instant Join with Code)
                    </option>
                    <option value="private">
                      Private (Owner Approval Required)
                    </option>
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="tripDesc">Description (optional)</Label>
                <Textarea
                  id="tripDesc"
                  placeholder="Tea gardens, toy train, and mountain sunrises..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>
            </>
          )}

          {step === 1 && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="startDate">Start Date</Label>
                  <div className="relative">
                    <Calendar className="absolute left-3 top-3 h-4 w-4 text-muted-foreground pointer-events-none" />
                    <Input
                      id="startDate"
                      type="date"
                      className="pl-9"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="endDate">End Date</Label>
                  <div className="relative">
                    <Calendar className="absolute left-3 top-3 h-4 w-4 text-muted-foreground pointer-events-none" />
                    <Input
                      id="endDate"
                      type="date"
                      className="pl-9"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              <div className="rounded-xl bg-primary/5 border border-primary/15 px-3.5 py-2.5 text-xs text-primary font-medium">
                Trip duration: <strong>{tripDaysCount}</strong>{" "}
                {tripDaysCount === 1 ? "day" : "days"} — we&apos;ll
                automatically generate day-by-day itinerary slots for you.
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="primaryDest">Primary Destination</Label>
                  <div className="relative">
                    <MapPin className="absolute left-3 top-3 h-4 w-4 text-muted-foreground pointer-events-none" />
                    <Input
                      id="primaryDest"
                      placeholder="Darjeeling, India"
                      className="pl-9"
                      value={primaryDestination}
                      onChange={(e) => setPrimaryDestination(e.target.value)}
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="tz">Trip Timezone</Label>
                  <div className="relative">
                    <Globe className="absolute left-3 top-3 h-4 w-4 text-muted-foreground pointer-events-none" />
                    <Select
                      id="tz"
                      value={timezone}
                      onChange={(e) => setTimezone(e.target.value)}
                      className="pl-9"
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
              </div>

              <div className="space-y-1.5">
                <Label>Additional Destinations (optional)</Label>
                <div className="flex gap-2">
                  <Input
                    placeholder="Kalimpong, Gangtok..."
                    value={extraDest}
                    onChange={(e) => setExtraDest(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && extraDest.trim()) {
                        e.preventDefault();
                        setAdditionalDestinations((d) => [
                          ...d,
                          extraDest.trim(),
                        ]);
                        setExtraDest("");
                      }
                    }}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      if (extraDest.trim()) {
                        setAdditionalDestinations((d) => [
                          ...d,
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
                {additionalDestinations.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1.5">
                    {additionalDestinations.map((d, i) => (
                      <span
                        key={i}
                        className="inline-flex items-center gap-1.5 rounded-full bg-surface-muted border border-border px-3 py-1 text-xs font-medium"
                      >
                        <MapPin className="h-3 w-3 text-primary" />
                        {d}
                        <button
                          type="button"
                          onClick={() =>
                            setAdditionalDestinations((prev) =>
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
            </>
          )}

          {step === 2 && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="currency">Trip Currency</Label>
                  <Select
                    id="currency"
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
                  <Label htmlFor="budget">Estimated Total Budget</Label>
                  <Input
                    id="budget"
                    type="number"
                    min="0"
                    step="0.01"
                    value={estimatedBudget}
                    onChange={(e) => setEstimatedBudget(e.target.value)}
                  />
                </div>
              </div>
              <div className="rounded-xl border border-border bg-surface-muted/40 p-4 text-xs text-muted-foreground space-y-1">
                <p className="font-medium text-foreground">
                  Smart Budget Tracking
                </p>
                <p>
                  You can track spending progress against{" "}
                  <strong className="text-foreground">
                    {formatMoney(
                      toMinorUnits(estimatedBudget || "0", currency),
                      currency
                    )}
                  </strong>{" "}
                  and configure per-category budget alerts inside Trip
                  Analytics.
                </p>
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <div className="rounded-xl border border-primary/20 bg-primary/5 p-3.5 text-sm text-foreground">
                A unique invitation code (like <code>TRP-8X92KQ</code>) and
                shareable link will be generated automatically as soon as you
                create the trip.
              </div>
              <div className="space-y-1.5">
                <Label>Teammate Email List (optional)</Label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Mail className="absolute left-3 top-3 h-4 w-4 text-muted-foreground pointer-events-none" />
                    <Input
                      type="email"
                      placeholder="friend@example.com"
                      className="pl-9"
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                    />
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      if (inviteEmail.trim()) {
                        setInviteEmails((prev) => [...prev, inviteEmail.trim()]);
                        setInviteEmail("");
                      }
                    }}
                  >
                    <Plus className="h-4 w-4" />
                    Add
                  </Button>
                </div>
              </div>
              {inviteEmails.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {inviteEmails.map((em, i) => (
                    <span
                      key={i}
                      className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 text-primary px-3 py-1 text-xs font-medium"
                    >
                      {em}
                      <button
                        type="button"
                        onClick={() =>
                          setInviteEmails((prev) =>
                            prev.filter((_, idx) => idx !== i)
                          )
                        }
                        className="hover:text-danger cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </>
          )}

          {step === 4 && (
            <div className="space-y-4">
              <div className="relative h-40 w-full overflow-hidden rounded-2xl border border-border">
                {coverImage && (
                  <img
                    src={coverImage}
                    alt={name}
                    className="h-full w-full object-cover"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
                <div className="absolute bottom-3.5 left-4 right-4 text-white">
                  <p className="text-lg font-bold">{name}</p>
                  <p className="text-xs text-white/85 flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" />
                    {primaryDestination}
                    {additionalDestinations.length > 0
                      ? ` + ${additionalDestinations.join(", ")}`
                      : ""}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-2xl border border-border bg-surface-muted/40 p-4 text-sm">
                <div>
                  <span className="text-xs text-muted-foreground">Dates</span>
                  <p className="font-semibold mt-0.5">
                    {startDate} → {endDate} ({tripDaysCount}d)
                  </p>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground">
                    Estimated Budget
                  </span>
                  <p className="font-semibold mt-0.5">
                    {formatMoney(
                      toMinorUnits(estimatedBudget || "0", currency),
                      currency
                    )}
                  </p>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground">
                    Visibility
                  </span>
                  <p className="font-semibold mt-0.5 capitalize">
                    {visibility.replace("_", " ")}
                  </p>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground">
                    Timezone
                  </span>
                  <p className="font-semibold mt-0.5">{timezone}</p>
                </div>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between pt-4 border-t border-border">
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                step === 0 ? router.back() : setStep((s) => s - 1)
              }
            >
              <ArrowLeft className="h-4 w-4" />
              {step === 0 ? "Cancel" : "Back"}
            </Button>

            {step < STEPS.length - 1 ? (
              <Button
                type="button"
                onClick={() => {
                  if (canAdvance(step)) setStep((s) => s + 1);
                }}
              >
                Next
                <ArrowRight className="h-4 w-4" />
              </Button>
            ) : (
              <Button
                type="button"
                onClick={handleCreate}
                disabled={submitting}
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                Create Trip
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
