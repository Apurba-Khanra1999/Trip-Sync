"use client";

import { use, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Check,
  Copy,
  Link2,
  Loader2,
  Plus,
  Share2,
  Trash2,
  UserCheck,
  UserX,
} from "lucide-react";
import { toast } from "sonner";
import { formatMoney } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { UserAvatar } from "@/components/common/user-avatar";
import { StatusBadge } from "@/components/common/status-badge";
import { ConfirmationDialog } from "@/components/common/confirmation-dialog";
import { Skeleton } from "@/components/ui/skeleton";

export default function TripMembersPage({
  params,
}: {
  params: Promise<{ tripId: string }>;
}) {
  const { tripId } = use(params);
  const queryClient = useQueryClient();
  const [removeTarget, setRemoveTarget] = useState<{
    userId: string;
    name: string;
  } | null>(null);
  const [requiresApproval, setRequiresApproval] = useState(false);

  const { data: tripData } = useQuery({
    queryKey: ["trip-detail", tripId],
    queryFn: async () => {
      const res = await fetch(`/api/trips/${tripId}`);
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
  });

  const { data: membersData, isLoading } = useQuery({
    queryKey: ["trip-members", tripId],
    queryFn: async () => {
      const res = await fetch(`/api/trips/${tripId}/members`);
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
  });

  const isAdmin =
    tripData?.myRole === "owner" || tripData?.myRole === "admin";

  const { data: invitesData } = useQuery({
    queryKey: ["trip-invitations", tripId],
    enabled: isAdmin,
    queryFn: async () => {
      const res = await fetch(`/api/trips/${tripId}/invitations`);
      if (!res.ok) return { invitations: [] };
      return res.json();
    },
  });

  const { data: requestsData } = useQuery({
    queryKey: ["trip-join-requests", tripId],
    enabled: isAdmin,
    queryFn: async () => {
      const res = await fetch(`/api/trips/${tripId}/join-requests`);
      if (!res.ok) return { requests: [] };
      return res.json();
    },
  });

  const generateInvite = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/trips/${tripId}/invitations`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requiresApproval }),
      });
      if (!res.ok) throw new Error("Failed to generate invitation");
      return res.json();
    },
    onSuccess: (json) => {
      queryClient.invalidateQueries({ queryKey: ["trip-invitations", tripId] });
      toast.success(`Invitation ${json.invitation.code} generated`);
    },
  });

  const revokeInvite = useMutation({
    mutationFn: async (invitationId: string) => {
      const res = await fetch(
        `/api/trips/${tripId}/invitations/${invitationId}`,
        { method: "DELETE" }
      );
      if (!res.ok) throw new Error("Failed to revoke");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["trip-invitations", tripId] });
      toast.success("Invitation revoked");
    },
  });

  const updateRole = useMutation({
    mutationFn: async (input: { targetUserId: string; role: string }) => {
      const res = await fetch(`/api/trips/${tripId}/members`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["trip-members", tripId] });
      toast.success("Member role updated");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const removeMember = useMutation({
    mutationFn: async (targetUserId: string) => {
      const res = await fetch(`/api/trips/${tripId}/members`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetUserId }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed");
    },
    onSuccess: () => {
      setRemoveTarget(null);
      queryClient.invalidateQueries({ queryKey: ["trip-members", tripId] });
      toast.success("Member removed");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const reviewRequest = useMutation({
    mutationFn: async (input: {
      requestId: string;
      decision: "approved" | "rejected";
    }) => {
      const res = await fetch(`/api/trips/${tripId}/join-requests`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      if (!res.ok) throw new Error("Failed");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["trip-join-requests", tripId] });
      queryClient.invalidateQueries({ queryKey: ["trip-members", tripId] });
      toast.success("Join request updated");
    },
  });

  function copyLink(code: string) {
    const url = `${window.location.origin}/join/${code}`;
    navigator.clipboard.writeText(url);
    toast.success("Invitation link copied!");
  }

  async function shareLink(code: string) {
    const url = `${window.location.origin}/join/${code}`;
    if (navigator.share) {
      await navigator.share({
        title: `Join ${tripData?.trip?.name || "TripSync"}`,
        text: `Use code ${code} to join our trip on TripSync!`,
        url,
      });
    } else {
      copyLink(code);
    }
  }

  if (isLoading) return <Skeleton className="h-72 w-full" />;

  const currency = tripData?.trip?.currency || "INR";
  const members = membersData?.members ?? [];
  const invitations = (invitesData?.invitations ?? []).filter(
    (i: { revokedAt: string | null }) => !i.revokedAt
  );
  const joinRequests = requestsData?.requests ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Members & Invites</h1>
        <p className="text-sm text-muted-foreground">
          Manage trip roles, invitations, and member financial summaries.
        </p>
      </div>

      {/* Invitations Section (Owner/Admin) */}
      {isAdmin && (
        <Card>
          <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <CardTitle>Trip Invitations</CardTitle>
              <CardDescription>
                Share an invite code or link so friends can join this trip.
              </CardDescription>
            </div>
            <div className="flex items-center gap-3">
              <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={requiresApproval}
                  onChange={(e) => setRequiresApproval(e.target.checked)}
                  className="accent-primary"
                />
                Require approval
              </label>
              <Button
                size="sm"
                onClick={() => generateInvite.mutate()}
                disabled={generateInvite.isPending}
              >
                {generateInvite.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                New Code
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {invitations.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No active invitation codes. Click &ldquo;New Code&rdquo; to
                create one.
              </p>
            ) : (
              invitations.map(
                (inv: {
                  id: string;
                  code: string;
                  usesCount: number;
                  maxUses: number | null;
                  requiresApproval: boolean;
                }) => (
                  <div
                    key={inv.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-3"
                  >
                    <div>
                      <span className="font-mono text-sm font-bold text-primary">
                        {inv.code}
                      </span>
                      <p className="text-xs text-muted-foreground">
                        Uses: {inv.usesCount}
                        {inv.maxUses ? ` / ${inv.maxUses}` : ""} ·{" "}
                        {inv.requiresApproval
                          ? "Approval required"
                          : "Instant join"}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => copyLink(inv.code)}
                      >
                        <Copy className="h-3.5 w-3.5" />
                        Copy Link
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => shareLink(inv.code)}
                      >
                        <Share2 className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => revokeInvite.mutate(inv.id)}
                        title="Revoke"
                      >
                        <Link2 className="h-3.5 w-3.5 text-danger" />
                      </Button>
                    </div>
                  </div>
                )
              )
            )}
          </CardContent>
        </Card>
      )}

      {/* Pending Join Requests */}
      {isAdmin && joinRequests.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Pending Join Requests ({joinRequests.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {joinRequests.map(
              (req: {
                id: string;
                name: string;
                email: string;
                image: string | null;
              }) => (
                <div
                  key={req.id}
                  className="flex items-center justify-between rounded-xl border border-border p-3"
                >
                  <div className="flex items-center gap-3">
                    <UserAvatar name={req.name} image={req.image} size="sm" />
                    <div>
                      <p className="text-sm font-medium">{req.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {req.email}
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      onClick={() =>
                        reviewRequest.mutate({
                          requestId: req.id,
                          decision: "approved",
                        })
                      }
                    >
                      <UserCheck className="h-4 w-4" />
                      Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        reviewRequest.mutate({
                          requestId: req.id,
                          decision: "rejected",
                        })
                      }
                    >
                      <UserX className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )
            )}
          </CardContent>
        </Card>
      )}

      {/* Members Grid */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold tracking-tight">
            Trip Members ({members.length})
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
          {members.map(
            (m: {
              userId: string;
              name: string;
              username: string | null;
              image: string | null;
              role: string;
              joinedAt: string;
              paidMinor: number;
              shareMinor: number;
              netBalanceMinor: number;
            }) => (
              <Card
                key={m.userId}
                className="hover:-translate-y-0.5 hover:shadow-md transition-all"
              >
                <CardContent className="p-4 sm:p-5 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <UserAvatar name={m.name} image={m.image} size="md" />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-semibold truncate">
                            {m.name}
                          </p>
                          <StatusBadge status={m.role} />
                        </div>
                        <p className="text-xs text-muted-foreground truncate mt-0.5">
                          @{m.username || "traveler"} · Joined{" "}
                          {new Date(m.joinedAt).toLocaleDateString()}
                        </p>
                      </div>
                    </div>

                    {isAdmin && m.role !== "owner" && (
                      <div className="flex items-center gap-1 shrink-0">
                        <Select
                          value={m.role}
                          onChange={(e) =>
                            updateRole.mutate({
                              targetUserId: m.userId,
                              role: e.target.value,
                            })
                          }
                          className="h-8 w-26 text-xs rounded-full"
                        >
                          <option value="member">Member</option>
                          <option value="editor">Editor</option>
                          <option value="admin">Admin</option>
                          {tripData?.myRole === "owner" && (
                            <option value="owner">Make Owner</option>
                          )}
                        </Select>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-muted-foreground hover:text-danger"
                          onClick={() =>
                            setRemoveTarget({ userId: m.userId, name: m.name })
                          }
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-2 rounded-2xl bg-surface-muted/60 p-3 text-xs">
                    <div>
                      <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                        Paid
                      </span>
                      <p className="font-semibold tabular-nums mt-0.5">
                        {formatMoney(m.paidMinor, currency)}
                      </p>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                        Share
                      </span>
                      <p className="font-semibold tabular-nums mt-0.5">
                        {formatMoney(m.shareMinor, currency)}
                      </p>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                        Net
                      </span>
                      <p
                        className={`font-bold tabular-nums mt-0.5 ${
                          m.netBalanceMinor > 0
                            ? "text-success"
                            : m.netBalanceMinor < 0
                              ? "text-danger"
                              : ""
                        }`}
                      >
                        {formatMoney(m.netBalanceMinor, currency)}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )
          )}
        </div>
      </div>

      <ConfirmationDialog
        open={Boolean(removeTarget)}
        onOpenChange={(open) => !open && setRemoveTarget(null)}
        title={`Remove ${removeTarget?.name}?`}
        description="They will lose access to this trip's itinerary, chat, and documents."
        confirmLabel="Remove Member"
        loading={removeMember.isPending}
        onConfirm={() => {
          if (removeTarget) removeMember.mutate(removeTarget.userId);
        }}
      />
    </div>
  );
}
