"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { KeyRound, Loader2, ShieldAlert, Smartphone, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  changePassword,
  deleteUser,
  listSessions,
  revokeSession,
} from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmationDialog } from "@/components/common/confirmation-dialog";

export default function SettingsPage() {
  const router = useRouter();
  const queryClient = useQueryClient();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [updatingPassword, setUpdatingPassword] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);

  const { data: prefsData } = useQuery({
    queryKey: ["notification-preferences"],
    queryFn: async () => {
      const res = await fetch("/api/notification-preferences");
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
  });

  const { data: sessionsData, refetch: refetchSessions } = useQuery({
    queryKey: ["active-sessions"],
    queryFn: async () => {
      const res = await listSessions();
      return res.data ?? [];
    },
  });

  const [prefs, setPrefs] = useState({
    emailInvitations: true,
    emailExpenses: true,
    emailSettlements: true,
    inAppMessages: true,
    inAppItinerary: true,
  });

  useEffect(() => {
    if (prefsData?.preferences) {
      setPrefs({
        emailInvitations: prefsData.preferences.emailInvitations,
        emailExpenses: prefsData.preferences.emailExpenses,
        emailSettlements: prefsData.preferences.emailSettlements,
        inAppMessages: prefsData.preferences.inAppMessages,
        inAppItinerary: prefsData.preferences.inAppItinerary,
      });
    }
  }, [prefsData]);

  const updatePrefs = useMutation({
    mutationFn: async (next: typeof prefs) => {
      const res = await fetch("/api/notification-preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(next),
      });
      if (!res.ok) throw new Error("Failed to save preferences");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notification-preferences"] });
      toast.success("Notification preferences saved");
    },
  });

  async function handlePasswordUpdate(e: React.FormEvent) {
    e.preventDefault();
    setUpdatingPassword(true);
    const res = await changePassword({
      currentPassword,
      newPassword,
      revokeOtherSessions: false,
    });
    setUpdatingPassword(false);
    if (res.error) {
      toast.error(res.error.message || "Could not update password");
      return;
    }
    setCurrentPassword("");
    setNewPassword("");
    toast.success("Password updated successfully");
  }

  async function handleRevokeSession(token: string) {
    const res = await revokeSession({ token });
    if (res.error) {
      toast.error("Failed to revoke session");
      return;
    }
    toast.success("Session revoked");
    refetchSessions();
  }

  async function handleDeleteAccount() {
    setDeletingAccount(true);
    const res = await deleteUser();
    setDeletingAccount(false);
    if (res.error) {
      toast.error(res.error.message || "Could not delete account");
      return;
    }
    toast.success("Account deleted");
    router.push("/");
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Account Settings</h1>
        <p className="text-sm text-muted-foreground">
          Manage your security, active sessions, and notification preferences.
        </p>
      </div>

      {/* Password */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-primary" />
            Update Password
          </CardTitle>
          <CardDescription>
            Choose a strong password of at least 8 characters.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handlePasswordUpdate} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="currentPassword">Current Password</Label>
              <Input
                id="currentPassword"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="newPassword">New Password</Label>
              <Input
                id="newPassword"
                type="password"
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
            </div>
            <Button type="submit" disabled={updatingPassword}>
              {updatingPassword && <Loader2 className="h-4 w-4 animate-spin" />}
              Update Password
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Notifications */}
      <Card>
        <CardHeader>
          <CardTitle>Notification Preferences</CardTitle>
          <CardDescription>
            Choose which trip updates trigger emails or in-app alerts.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {(
            [
              ["emailInvitations", "Email me when I receive a trip invitation"],
              ["emailExpenses", "Email me when an expense is added or edited"],
              ["emailSettlements", "Email me about settlement requests"],
              ["inAppMessages", "In-app notifications for group chat messages"],
              ["inAppItinerary", "In-app notifications for itinerary updates"],
            ] as const
          ).map(([key, label]) => (
            <label
              key={key}
              className="flex items-center justify-between rounded-xl border border-border p-3 cursor-pointer hover:bg-surface-muted/50"
            >
              <span className="text-sm">{label}</span>
              <input
                type="checkbox"
                className="h-4 w-4 accent-primary"
                checked={prefs[key]}
                onChange={(e) => {
                  const next = { ...prefs, [key]: e.target.checked };
                  setPrefs(next);
                  updatePrefs.mutate(next);
                }}
              />
            </label>
          ))}
        </CardContent>
      </Card>

      {/* Active Sessions */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Smartphone className="h-5 w-5 text-primary" />
            Active Sessions
          </CardTitle>
          <CardDescription>
            Devices currently signed in to your TripSync account.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {(sessionsData ?? []).map((s) => (
            <div
              key={s.id}
              className="flex items-center justify-between rounded-xl border border-border p-3 text-sm"
            >
              <div className="min-w-0">
                <p className="font-medium truncate">
                  {s.userAgent || "Web Browser"}
                </p>
                <p className="text-xs text-muted-foreground">
                  IP: {s.ipAddress || "Unknown"} · Expires{" "}
                  {new Date(s.expiresAt).toLocaleDateString()}
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleRevokeSession(s.token)}
              >
                Revoke
              </Button>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Danger Zone */}
      <Card className="border-danger/40">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-danger">
            <ShieldAlert className="h-5 w-5" />
            Delete Account
          </CardTitle>
          <CardDescription>
            Permanently delete your account and personal profile data.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button
            variant="destructive"
            onClick={() => setDeleteDialogOpen(true)}
          >
            <Trash2 className="h-4 w-4" />
            Delete My Account
          </Button>
        </CardContent>
      </Card>

      <ConfirmationDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        title="Delete your TripSync account?"
        description="This action is permanent and cannot be undone."
        confirmLabel="Delete Account"
        loading={deletingAccount}
        onConfirm={handleDeleteAccount}
      />
    </div>
  );
}
