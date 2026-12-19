"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  AtSign,
  Calendar,
  Camera,
  Check,
  Globe,
  ImagePlus,
  Link2,
  Loader2,
  Mail,
  Phone,
  Save,
  Trash2,
  UploadCloud,
  User,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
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
import { UserAvatar } from "@/components/common/user-avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { COVER_PRESETS } from "@/components/trips/cover-image-uploader";

const CURRENCIES = ["INR", "USD", "EUR", "GBP", "JPY", "AUD", "SGD", "THB"];
const TIMEZONES = [
  "Asia/Kolkata",
  "UTC",
  "America/New_York",
  "America/Los_Angeles",
  "Europe/London",
  "Europe/Paris",
  "Asia/Tokyo",
  "Asia/Singapore",
];

export default function ProfilePage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["profile"],
    queryFn: async () => {
      const res = await fetch("/api/profile");
      if (!res.ok) throw new Error("Failed to load profile");
      return res.json();
    },
  });

  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [image, setImage] = useState("");
  const [coverImage, setCoverImage] = useState("");
  const [phone, setPhone] = useState("");
  const [bio, setBio] = useState("");
  const [preferredCurrency, setPreferredCurrency] = useState("INR");
  const [preferredTimezone, setPreferredTimezone] = useState("Asia/Kolkata");

  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [showAvatarUrl, setShowAvatarUrl] = useState(false);
  const [showCoverEditor, setShowCoverEditor] = useState(false);

  useEffect(() => {
    if (data?.user) {
      setName(data.user.name || "");
      setImage(data.user.image || "");
    }
    if (data?.profile) {
      setUsername(data.profile.username || "");
      setCoverImage(data.profile.coverImage || "");
      setPhone(data.profile.phone || "");
      setBio(data.profile.bio || "");
      setPreferredCurrency(data.profile.preferredCurrency || "INR");
      setPreferredTimezone(data.profile.preferredTimezone || "Asia/Kolkata");
    }
  }, [data]);

  async function handleImageUpload(
    file: File,
    kind: "avatar" | "cover"
  ) {
    if (!file.type.startsWith("image/")) {
      toast.error("Please choose a PNG, JPG, or WEBP image");
      return;
    }

    const setUploading =
      kind === "avatar" ? setUploadingAvatar : setUploadingCover;
    const endpoint =
      kind === "avatar" ? "/api/uploads/avatar" : "/api/uploads/cover";

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch(endpoint, {
        method: "POST",
        body: formData,
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || `Failed to upload ${kind} image`);
      }
      if (kind === "avatar") {
        setImage(json.url);
      } else {
        setCoverImage(json.url);
      }
      toast.success(
        `${
          kind === "avatar" ? "Profile picture" : "Cover picture"
        } uploaded! Click Save Profile to apply.`
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : `Failed to upload ${kind} image`
      );
    } finally {
      setUploading(false);
    }
  }

  const mutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          image,
          coverImage,
          username,
          phone,
          bio,
          preferredCurrency,
          preferredTimezone,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to update profile");
      return json;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["profile"] });
      router.refresh();
      toast.success("Profile updated!");
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });

  if (isLoading) {
    return (
      <div className="max-w-3xl mx-auto space-y-5">
        <Skeleton className="h-52 w-full rounded-2xl" />
        <Skeleton className="h-80 w-full rounded-2xl" />
      </div>
    );
  }

  const displayName = name || data?.user?.name || "Traveler";
  const displayUsername = username || data?.profile?.username || "traveler";
  const memberSince = data?.user?.createdAt
    ? new Date(data.user.createdAt).toLocaleDateString(undefined, {
        month: "short",
        year: "numeric",
      })
    : "Recently";

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Your Profile</h1>
        <p className="text-sm text-muted-foreground">
          Manage your profile picture, cover banner, personal info, and
          preferences.
        </p>
      </div>

      {/* Hidden File Inputs */}
      <input
        ref={avatarInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          const selected = e.target.files?.[0];
          if (selected) handleImageUpload(selected, "avatar");
          e.target.value = "";
        }}
      />
      <input
        ref={coverInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          const selected = e.target.files?.[0];
          if (selected) handleImageUpload(selected, "cover");
          e.target.value = "";
        }}
      />

      {/* Profile Hero Card */}
      <Card className="overflow-hidden">
        <div className="relative h-32 sm:h-40 w-full bg-gradient-to-r from-primary via-indigo-500 to-violet-500">
          {coverImage ? (
            <img
              src={coverImage}
              alt="Profile cover"
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="absolute inset-0 opacity-15 bg-[radial-gradient(circle_at_top_right,_#ffffff_0%,_transparent_60%)]" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent" />

          <div className="absolute top-3 right-3 flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              className="bg-white/90 text-foreground hover:bg-white shadow-sm h-8 text-xs"
              onClick={() => setShowCoverEditor((s) => !s)}
            >
              <ImagePlus className="h-3.5 w-3.5" />
              {showCoverEditor ? "Done" : "Change Cover"}
            </Button>
          </div>
        </div>

        <CardContent className="px-4 sm:px-6 pb-6 pt-0">
          {/* Responsive Avatar & Name Row */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-10 sm:-mt-12">
            <div className="flex flex-col sm:flex-row sm:items-end gap-3 sm:gap-4 min-w-0">
              <div className="relative self-start shrink-0">
                <UserAvatar
                  name={displayName}
                  image={image}
                  size="lg"
                  className="h-20 w-20 sm:h-24 sm:w-24 text-xl sm:text-2xl ring-4 ring-surface shadow-md bg-surface"
                />
                <button
                  type="button"
                  onClick={() => avatarInputRef.current?.click()}
                  disabled={uploadingAvatar}
                  title="Upload profile picture"
                  className="absolute bottom-0 right-0 flex h-8 w-8 items-center justify-center rounded-full bg-primary text-white shadow-md hover:bg-primary-hover transition-colors ring-2 ring-surface cursor-pointer"
                >
                  {uploadingAvatar ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Camera className="h-4 w-4" />
                  )}
                </button>
              </div>

              <div className="min-w-0 pb-0.5">
                <h2 className="text-lg sm:text-xl font-bold text-foreground break-words">
                  {displayName}
                </h2>
                <p className="text-sm text-muted-foreground break-all">
                  @{displayUsername}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="default" className="gap-1">
                <Wallet className="h-3 w-3" />
                {preferredCurrency}
              </Badge>
              <Badge variant="secondary" className="gap-1">
                <Calendar className="h-3 w-3" />
                Joined {memberSince}
              </Badge>
            </div>
          </div>

          {/* Cover Picture Editor (Expandable) */}
          {showCoverEditor && (
            <div className="mt-5 rounded-2xl border border-border bg-surface-muted/40 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Cover Picture
                </Label>
                <div className="flex items-center gap-2">
                  {coverImage && (
                    <button
                      type="button"
                      onClick={() => setCoverImage("")}
                      className="inline-flex items-center gap-1 text-xs font-medium text-danger hover:underline cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" />
                      Reset to Gradient
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={uploadingCover}
                  onClick={() => coverInputRef.current?.click()}
                  className="w-full sm:w-auto"
                >
                  {uploadingCover ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <UploadCloud className="h-4 w-4" />
                  )}
                  Upload Cover Photo
                </Button>
                <Input
                  value={coverImage}
                  onChange={(e) => setCoverImage(e.target.value)}
                  placeholder="Or paste cover image URL..."
                  className="h-9 text-xs flex-1"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {COVER_PRESETS.map((preset) => {
                  const active = coverImage === preset.url;
                  return (
                    <button
                      key={preset.url}
                      type="button"
                      onClick={() => setCoverImage(preset.url)}
                      className={`relative h-14 rounded-xl overflow-hidden border-2 transition-all cursor-pointer ${
                        active
                          ? "border-primary ring-2 ring-primary/20"
                          : "border-transparent hover:border-border"
                      }`}
                    >
                      <img
                        src={preset.url}
                        alt={preset.label}
                        className="h-full w-full object-cover"
                      />
                      <div className="absolute inset-0 bg-black/25 flex items-end p-1.5">
                        <span className="text-[10px] font-medium text-white">
                          {preset.label}
                        </span>
                      </div>
                      {active && (
                        <span className="absolute top-1 right-1 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-white">
                          <Check className="h-2.5 w-2.5" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Profile Picture Upload Controls */}
          <div className="mt-5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Profile Picture
              </Label>
              <div className="flex items-center gap-3">
                {image && (
                  <button
                    type="button"
                    onClick={() => setImage("")}
                    className="inline-flex items-center gap-1 text-xs font-medium text-danger hover:underline cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                    Remove
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowAvatarUrl((s) => !s)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline cursor-pointer"
                >
                  <Link2 className="h-3.5 w-3.5" />
                  {showAvatarUrl ? "Hide URL" : "Use image URL"}
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => avatarInputRef.current?.click()}
              disabled={uploadingAvatar}
              className="w-full flex items-center justify-center gap-2.5 rounded-xl border border-dashed border-border bg-surface-muted/40 px-4 py-3 text-xs text-muted-foreground hover:border-primary/50 hover:text-foreground transition-colors cursor-pointer text-center"
            >
              {uploadingAvatar ? (
                <Loader2 className="h-4 w-4 animate-spin text-primary shrink-0" />
              ) : (
                <UploadCloud className="h-4 w-4 text-primary shrink-0" />
              )}
              <span>
                <strong>Tap to upload</strong> a profile photo (PNG, JPG, WEBP
                up to 10 MB)
              </span>
            </button>

            {showAvatarUrl && (
              <Input
                id="image"
                value={image}
                onChange={(e) => setImage(e.target.value)}
                placeholder="https://..."
              />
            )}
          </div>
        </CardContent>
      </Card>

      {/* Profile Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          mutation.mutate();
        }}
        className="space-y-6"
      >
        <Card>
          <CardHeader>
            <CardTitle>Personal Information</CardTitle>
            <CardDescription>
              How your travel crew sees you across trips, expenses, and chat.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="name">Full Name</Label>
                <div className="relative">
                  <User className="absolute left-3 top-3 h-4 w-4 text-muted-foreground pointer-events-none" />
                  <Input
                    id="name"
                    className="pl-9"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="username">Username</Label>
                <div className="relative">
                  <AtSign className="absolute left-3 top-3 h-4 w-4 text-muted-foreground pointer-events-none" />
                  <Input
                    id="username"
                    className="pl-9"
                    value={username}
                    onChange={(e) => setUsername(e.target.value.toLowerCase())}
                    required
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="email">Email Address</Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-3 h-4 w-4 text-muted-foreground pointer-events-none" />
                  <Input
                    id="email"
                    className="pl-9 bg-surface-muted/50"
                    value={data?.user?.email || ""}
                    disabled
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="phone">Phone Number (optional)</Label>
                <div className="relative">
                  <Phone className="absolute left-3 top-3 h-4 w-4 text-muted-foreground pointer-events-none" />
                  <Input
                    id="phone"
                    className="pl-9"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="bio">Bio</Label>
              <Textarea
                id="bio"
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Tell your travel buddies a bit about yourself..."
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Regional Preferences</CardTitle>
            <CardDescription>
              Default currency and timezone used for your personal summaries.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="currency">Preferred Currency</Label>
                <div className="relative">
                  <Wallet className="absolute left-3 top-3 h-4 w-4 text-muted-foreground pointer-events-none" />
                  <Select
                    id="currency"
                    className="pl-9"
                    value={preferredCurrency}
                    onChange={(e) => setPreferredCurrency(e.target.value)}
                  >
                    {CURRENCIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="timezone">Preferred Timezone</Label>
                <div className="relative">
                  <Globe className="absolute left-3 top-3 h-4 w-4 text-muted-foreground pointer-events-none" />
                  <Select
                    id="timezone"
                    className="pl-9"
                    value={preferredTimezone}
                    onChange={(e) => setPreferredTimezone(e.target.value)}
                  >
                    {TIMEZONES.map((tz) => (
                      <option key={tz} value={tz}>
                        {tz}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <Button
                type="submit"
                disabled={mutation.isPending}
                className="w-full sm:w-auto"
              >
                {mutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                Save Profile
              </Button>
            </div>
          </CardContent>
        </Card>
      </form>
    </div>
  );
}
