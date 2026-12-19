"use client";

import { use, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Check, CheckCircle2, Loader2, Lock, Plus, Wallet, X } from "lucide-react";
import { toast } from "sonner";
import { formatMoney, toMajorUnits, toMinorUnits } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { StatusBadge } from "@/components/common/status-badge";
import { UserAvatar } from "@/components/common/user-avatar";
import { Skeleton } from "@/components/ui/skeleton";

export default function BalancesPage({
  params,
}: {
  params: Promise<{ tripId: string }>;
}) {
  const { tripId } = use(params);
  const queryClient = useQueryClient();

  const [settleOpen, setSettleOpen] = useState(false);
  const [payerId, setPayerId] = useState("");
  const [receiverId, setReceiverId] = useState("");
  const [amount, setAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("UPI");
  const [referenceNumber, setReferenceNumber] = useState("");
  const [notes, setNotes] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["trip-balances", tripId],
    queryFn: async () => {
      const res = await fetch(`/api/trips/${tripId}/balances`);
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
  });

  const currency = data?.currency || "INR";
  const members = data?.members ?? [];
  const canViewAll = Boolean(data?.canViewAll);
  const currentUserId = data?.currentUserId || "";

  const recordSettlement = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/trips/${tripId}/settlements`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          payerId,
          receiverId,
          amountMinor: toMinorUnits(amount || "0", currency),
          paymentMethod,
          referenceNumber: referenceNumber || undefined,
          notes: notes || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to record settlement");
      return json;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["trip-balances", tripId] });
      setSettleOpen(false);
      setReferenceNumber("");
      setNotes("");
      toast.success("Settlement recorded! Awaiting confirmation.");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const updateStatus = useMutation({
    mutationFn: async (input: {
      settlementId: string;
      status: "completed" | "rejected" | "disputed";
    }) => {
      const res = await fetch(
        `/api/trips/${tripId}/settlements/${input.settlementId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: input.status }),
        }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["trip-balances", tripId] });
      queryClient.invalidateQueries({ queryKey: ["trip-expenses", tripId] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-trips"] });
      toast.success("Settlement status updated");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  function openSuggested(fromId: string, toId: string, amtMinor: number) {
    setPayerId(fromId);
    setReceiverId(toId);
    setAmount(String(toMajorUnits(amtMinor, currency)));
    setSettleOpen(true);
  }

  if (isLoading) return <Skeleton className="h-96 w-full" />;

  const balances = data?.balances ?? [];
  const suggested = data?.suggestedTransfers ?? [];
  const settlementList = data?.settlements ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Balances & Settlements
          </h1>
          <p className="text-sm text-muted-foreground">
            {canViewAll
              ? "All members' balances, simplified debt suggestions, and settlement history."
              : "Your personal dues, suggested payments, and settlement history."}
          </p>
        </div>
        <Button
          onClick={() => {
            const defaultPayer = canViewAll
              ? members[0]?.userId || ""
              : currentUserId;
            const defaultReceiver =
              members.find((m: { userId: string }) => m.userId !== defaultPayer)
                ?.userId || "";
            setPayerId(defaultPayer);
            setReceiverId(defaultReceiver);
            setAmount("");
            setSettleOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          Record Payment
        </Button>
      </div>

      {!canViewAll && (
        <div className="flex items-center gap-2 rounded-xl border border-border bg-surface-muted/50 px-3.5 py-2.5 text-xs text-muted-foreground">
          <Lock className="h-3.5 w-3.5 shrink-0 text-primary" />
          Showing only balances and settlements related to your dues. Only the
          trip owner and expense creators can view everyone&apos;s balances.
        </div>
      )}

      {/* Member Balances */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
        {balances.map(
          (b: {
            userId: string;
            paidMinor: number;
            shareMinor: number;
            netBalanceMinor: number;
            user: { name: string; image: string | null };
          }) => (
            <Card
              key={b.userId}
              className={`hover:-translate-y-0.5 hover:shadow-md transition-all ${
                b.netBalanceMinor > 0
                  ? "bg-gradient-to-br from-emerald-50/70 via-white to-white"
                  : b.netBalanceMinor < 0
                    ? "bg-gradient-to-br from-rose-50/70 via-white to-white"
                    : ""
              }`}
            >
              <CardContent className="p-4 sm:p-5 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <UserAvatar
                      name={b.user.name}
                      image={b.user.image}
                      size="md"
                    />
                    <div className="min-w-0">
                      <p className="font-semibold text-sm truncate">
                        {b.user.name}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {b.netBalanceMinor > 0
                          ? "Should receive"
                          : b.netBalanceMinor < 0
                            ? "Owes group"
                            : "All settled"}
                      </p>
                    </div>
                  </div>
                  <p
                    className={`text-base font-bold tabular-nums shrink-0 ${
                      b.netBalanceMinor > 0
                        ? "text-success"
                        : b.netBalanceMinor < 0
                          ? "text-danger"
                          : "text-muted-foreground"
                    }`}
                  >
                    {b.netBalanceMinor === 0
                      ? "Settled"
                      : `${b.netBalanceMinor > 0 ? "+" : ""}${formatMoney(
                          b.netBalanceMinor,
                          currency
                        )}`}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2 rounded-2xl bg-surface-muted/60 p-2.5 text-xs">
                  <div>
                    <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                      Paid
                    </span>
                    <p className="font-semibold tabular-nums mt-0.5">
                      {formatMoney(b.paidMinor, currency)}
                    </p>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                      Share
                    </span>
                    <p className="font-semibold tabular-nums mt-0.5">
                      {formatMoney(b.shareMinor, currency)}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )
        )}
      </div>

      {/* Suggested Simplified Transfers */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Wallet className="h-5 w-5 text-primary" />
            Suggested Simplified Payments
          </CardTitle>
          <CardDescription>
            Minimum transactions needed to settle everyone&apos;s balance.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2.5">
          {suggested.length === 0 ? (
            <div className="flex items-center gap-2 text-sm text-success py-2">
              <CheckCircle2 className="h-4 w-4" />
              Everyone is completely settled!
            </div>
          ) : (
            suggested.map(
              (
                t: {
                  fromUserId: string;
                  toUserId: string;
                  amountMinor: number;
                  fromUser?: { name: string };
                  toUser?: { name: string };
                },
                idx: number
              ) => (
                <div
                  key={idx}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-3"
                >
                  <div className="flex items-center gap-2 text-sm">
                    <span className="font-semibold">
                      {t.fromUser?.name || "Member"}
                    </span>
                    <ArrowRight className="h-4 w-4 text-muted-foreground" />
                    <span className="font-semibold">
                      {t.toUser?.name || "Member"}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-bold text-primary">
                      {formatMoney(t.amountMinor, currency)}
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        openSuggested(t.fromUserId, t.toUserId, t.amountMinor)
                      }
                    >
                      Settle Now
                    </Button>
                  </div>
                </div>
              )
            )
          )}
        </CardContent>
      </Card>

      {/* Settlement History */}
      <Card>
        <CardHeader>
          <CardTitle>Settlement History</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {settlementList.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No settlement payments recorded yet.
            </p>
          ) : (
            settlementList.map(
              (s: {
                id: string;
                amountMinor: number;
                currency: string;
                status: string;
                paymentMethod: string | null;
                referenceNumber: string | null;
                createdAt: string;
                payer?: { name: string };
                receiver?: { name: string };
              }) => (
                <div
                  key={s.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-3.5"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2 text-sm">
                      <span className="font-semibold">
                        {s.payer?.name || "Member"}
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
                      <span className="font-semibold">
                        {s.receiver?.name || "Member"}
                      </span>
                      <StatusBadge status={s.status} />
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {s.paymentMethod || "Transfer"}
                      {s.referenceNumber ? ` · Ref: ${s.referenceNumber}` : ""} ·{" "}
                      {new Date(s.createdAt).toLocaleDateString()}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm">
                      {formatMoney(s.amountMinor, s.currency)}
                    </span>
                    {s.status === "pending" && (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          className="text-success"
                          onClick={() =>
                            updateStatus.mutate({
                              settlementId: s.id,
                              status: "completed",
                            })
                          }
                        >
                          <Check className="h-3.5 w-3.5" />
                          Confirm
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-danger"
                          onClick={() =>
                            updateStatus.mutate({
                              settlementId: s.id,
                              status: "rejected",
                            })
                          }
                        >
                          <X className="h-3.5 w-3.5" />
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              )
            )
          )}
        </CardContent>
      </Card>

      {/* Record Settlement Modal */}
      <Dialog open={settleOpen} onOpenChange={setSettleOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Record Settlement Payment</DialogTitle>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              recordSettlement.mutate();
            }}
            className="space-y-4"
          >
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Payer (From)</Label>
                <Select
                  value={payerId}
                  disabled={!canViewAll}
                  onChange={(e) => setPayerId(e.target.value)}
                >
                  {members.map((m: { userId: string; name: string }) => (
                    <option key={m.userId} value={m.userId}>
                      {m.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Receiver (To)</Label>
                <Select
                  value={receiverId}
                  onChange={(e) => setReceiverId(e.target.value)}
                >
                  {members.map((m: { userId: string; name: string }) => (
                    <option key={m.userId} value={m.userId}>
                      {m.name}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Amount ({currency})</Label>
                <Input
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>Method</Label>
                <Select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                >
                  <option value="UPI">UPI</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="Cash">Cash</option>
                  <option value="Card">Card</option>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Reference / Transaction ID (optional)</Label>
              <Input
                value={referenceNumber}
                onChange={(e) => setReferenceNumber(e.target.value)}
                placeholder="UPI Ref #123456"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Notes (optional)</Label>
              <Input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
            <Button
              type="submit"
              className="w-full"
              disabled={recordSettlement.isPending}
            >
              {recordSettlement.isPending && (
                <Loader2 className="h-4 w-4 animate-spin" />
              )}
              {recordSettlement.isPending ? "Recording..." : "Record Payment"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
