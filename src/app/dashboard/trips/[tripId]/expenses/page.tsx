"use client";

import { use, useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Eye,
  Loader2,
  Lock,
  Pencil,
  PieChart as PieChartIcon,
  Plus,
  Receipt,
  Search,
  Trash2,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { useSession } from "@/lib/auth-client";
import { formatMoney, toMajorUnits, toMinorUnits } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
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

const CATEGORIES = [
  "Accommodation",
  "Transportation",
  "Food and Drinks",
  "Shopping",
  "Activities",
  "Tickets",
  "Fuel",
  "Miscellaneous",
];

interface MemberItem {
  userId: string;
  name: string;
  image: string | null;
}

interface ExpenseParticipantItem {
  userId: string;
  shareAmountMinor: number;
  sharePercentage: number | null;
  shareUnits: number | null;
  user: MemberItem;
}

interface ExpenseItem {
  id: string;
  title: string;
  description: string | null;
  amountMinor: number;
  currency: string;
  categoryName: string;
  expenseDate: string;
  paidById: string;
  createdById: string;
  splitMethod: "equal" | "unequal" | "percentage" | "shares";
  canManage: boolean;
  paidBy: MemberItem;
  participants: ExpenseParticipantItem[];
}

export default function ExpensesPage({
  params,
}: {
  params: Promise<{ tripId: string }>;
}) {
  const { tripId } = use(params);
  const { data: session } = useSession();
  const queryClient = useQueryClient();

  const [filterTab, setFilterTab] = useState<
    "all" | "paid_by_me" | "involving_me"
  >("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<ExpenseItem | null>(
    null
  );
  const [viewingExpense, setViewingExpense] = useState<ExpenseItem | null>(
    null
  );
  const [deleteId, setDeleteId] = useState<string | null>(null);

  // Add/Edit Expense form
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [categoryName, setCategoryName] = useState("Food and Drinks");
  const [expenseDate, setExpenseDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [paidById, setPaidById] = useState("");
  const [splitMethod, setSplitMethod] = useState<
    "equal" | "unequal" | "percentage" | "shares"
  >("equal");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [customValues, setCustomValues] = useState<Record<string, string>>({});
  const [description, setDescription] = useState("");

  const { data, isLoading } = useQuery<{
    expenses: ExpenseItem[];
    members: MemberItem[];
    currency: string;
    currentUserId: string;
    summary: {
      totalExpensesMinor: number;
      myContributionMinor: number;
      myShareMinor: number;
      myNetBalanceMinor: number;
    };
  }>({
    queryKey: ["trip-expenses", tripId],
    queryFn: async () => {
      const res = await fetch(`/api/trips/${tripId}/expenses`);
      if (!res.ok) throw new Error("Failed to load expenses");
      return res.json();
    },
  });

  const members = data?.members ?? [];
  const currency = data?.currency || "INR";
  const currentUserId = data?.currentUserId || session?.user?.id || "";

  function openAddModal() {
    setEditingExpense(null);
    setTitle("");
    setAmount("");
    setCategoryName("Food and Drinks");
    setExpenseDate(new Date().toISOString().slice(0, 10));
    setPaidById(currentUserId || members[0]?.userId || "");
    setSplitMethod("equal");
    setSelectedIds(members.map((m) => m.userId));
    setCustomValues({});
    setDescription("");
    setFormOpen(true);
  }

  function openEditModal(exp: ExpenseItem) {
    setViewingExpense(null);
    setEditingExpense(exp);
    setTitle(exp.title);
    setAmount(String(toMajorUnits(exp.amountMinor, exp.currency)));
    setCategoryName(exp.categoryName);
    setExpenseDate(new Date(exp.expenseDate).toISOString().slice(0, 10));
    setPaidById(exp.paidById);
    setSplitMethod(exp.splitMethod);
    setSelectedIds(exp.participants.map((p) => p.userId));

    const vals: Record<string, string> = {};
    for (const p of exp.participants) {
      if (exp.splitMethod === "unequal") {
        vals[p.userId] = String(toMajorUnits(p.shareAmountMinor, exp.currency));
      } else if (exp.splitMethod === "percentage") {
        vals[p.userId] = String(((p.sharePercentage ?? 0) / 100).toFixed(2));
      } else if (exp.splitMethod === "shares") {
        vals[p.userId] = String(p.shareUnits ?? 1);
      }
    }
    setCustomValues(vals);
    setDescription(exp.description || "");
    setFormOpen(true);
  }

  const saveExpense = useMutation({
    mutationFn: async () => {
      const totalMinor = toMinorUnits(amount || "0", currency);
      if (totalMinor <= 0) throw new Error("Enter a valid positive amount");
      if (selectedIds.length === 0)
        throw new Error("Select at least one participant");

      const participants = selectedIds.map((uid) => {
        const raw = customValues[uid] || "0";
        if (splitMethod === "unequal") {
          return { userId: uid, amountMinor: toMinorUnits(raw, currency) };
        }
        if (splitMethod === "percentage") {
          return {
            userId: uid,
            percentageBps: Math.round(parseFloat(raw || "0") * 100),
          };
        }
        if (splitMethod === "shares") {
          return { userId: uid, shareUnits: parseInt(raw || "1", 10) };
        }
        return { userId: uid };
      });

      const isEdit = Boolean(editingExpense);
      const url = isEdit
        ? `/api/trips/${tripId}/expenses/${editingExpense!.id}`
        : `/api/trips/${tripId}/expenses`;

      const res = await fetch(url, {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim() || undefined,
          amountMinor: totalMinor,
          currency,
          categoryName,
          expenseDate,
          paidById,
          splitMethod,
          participants,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to save expense");
      return json;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["trip-expenses", tripId] });
      queryClient.invalidateQueries({ queryKey: ["trip-balances", tripId] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-trips"] });
      setFormOpen(false);
      setEditingExpense(null);
      toast.success(
        editingExpense ? "Expense updated!" : "Expense recorded & split!"
      );
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteExpense = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/trips/${tripId}/expenses/${id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to delete expense");
    },
    onSuccess: () => {
      setDeleteId(null);
      setViewingExpense(null);
      queryClient.invalidateQueries({ queryKey: ["trip-expenses", tripId] });
      queryClient.invalidateQueries({ queryKey: ["trip-balances", tripId] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-trips"] });
      toast.success("Expense deleted");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const filtered = useMemo(() => {
    return (data?.expenses ?? []).filter((e) => {
      if (filterTab === "paid_by_me" && e.paidById !== currentUserId) {
        return false;
      }
      if (
        filterTab === "involving_me" &&
        e.paidById !== currentUserId &&
        !e.participants.some((p) => p.userId === currentUserId)
      ) {
        return false;
      }
      if (categoryFilter !== "all" && e.categoryName !== categoryFilter) {
        return false;
      }
      if (
        search.trim() &&
        !e.title.toLowerCase().includes(search.toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [data?.expenses, filterTab, categoryFilter, search, currentUserId]);

  if (isLoading) return <Skeleton className="h-96 w-full" />;

  const summary = data?.summary;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Trip Expenses</h1>
          <p className="text-sm text-muted-foreground">
            Record bills and split them equally, unequally, by %, or by shares.
          </p>
        </div>
        <Button onClick={openAddModal}>
          <Plus className="h-4 w-4" />
          Add Expense
        </Button>
      </div>

      {/* Bento Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Card
          interactive
          onClick={() => setFilterTab("all")}
          className={
            filterTab === "all" ? "ring-1 ring-primary/25 border-primary/30" : ""
          }
        >
          <CardContent className="p-4 sm:p-5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Total Spend
              </span>
              <div className="h-8 w-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                <Receipt className="h-4 w-4" />
              </div>
            </div>
            <p className="text-xl sm:text-2xl font-bold tabular-nums">
              {formatMoney(summary?.totalExpensesMinor ?? 0, currency)}
            </p>
          </CardContent>
        </Card>
        <Card
          interactive
          onClick={() =>
            setFilterTab(filterTab === "paid_by_me" ? "all" : "paid_by_me")
          }
          className={
            filterTab === "paid_by_me"
              ? "ring-1 ring-primary/25 border-primary/30"
              : ""
          }
        >
          <CardContent className="p-4 sm:p-5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                My Contribution
              </span>
              <div className="h-8 w-8 rounded-xl bg-indigo-500/10 text-indigo-600 flex items-center justify-center">
                <TrendingUp className="h-4 w-4" />
              </div>
            </div>
            <p className="text-xl sm:text-2xl font-bold tabular-nums">
              {formatMoney(summary?.myContributionMinor ?? 0, currency)}
            </p>
          </CardContent>
        </Card>
        <Card
          interactive
          onClick={() =>
            setFilterTab(filterTab === "involving_me" ? "all" : "involving_me")
          }
          className={
            filterTab === "involving_me"
              ? "ring-1 ring-primary/25 border-primary/30"
              : ""
          }
        >
          <CardContent className="p-4 sm:p-5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                My Share
              </span>
              <div className="h-8 w-8 rounded-xl bg-violet-500/10 text-violet-600 flex items-center justify-center">
                <PieChartIcon className="h-4 w-4" />
              </div>
            </div>
            <p className="text-xl sm:text-2xl font-bold tabular-nums">
              {formatMoney(summary?.myShareMinor ?? 0, currency)}
            </p>
          </CardContent>
        </Card>
        <Card
          className={`hover:shadow-md transition-shadow ${
            (summary?.myNetBalanceMinor ?? 0) > 0
              ? "bg-gradient-to-br from-emerald-50/70 via-white to-white"
              : (summary?.myNetBalanceMinor ?? 0) < 0
                ? "bg-gradient-to-br from-rose-50/70 via-white to-white"
                : ""
          }`}
        >
          <CardContent className="p-4 sm:p-5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Net Balance
              </span>
              <div
                className={`h-8 w-8 rounded-xl flex items-center justify-center ${
                  (summary?.myNetBalanceMinor ?? 0) > 0
                    ? "bg-success/15 text-success"
                    : (summary?.myNetBalanceMinor ?? 0) < 0
                      ? "bg-danger/15 text-danger"
                      : "bg-surface-muted text-muted-foreground"
                }`}
              >
                <Wallet className="h-4 w-4" />
              </div>
            </div>
            <p
              className={`text-xl sm:text-2xl font-bold tabular-nums ${
                (summary?.myNetBalanceMinor ?? 0) > 0
                  ? "text-success"
                  : (summary?.myNetBalanceMinor ?? 0) < 0
                    ? "text-danger"
                    : ""
              }`}
            >
              {formatMoney(summary?.myNetBalanceMinor ?? 0, currency)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3 justify-between">
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
          {(
            [
              ["all", "All Expenses"],
              ["paid_by_me", "Paid by Me"],
              ["involving_me", "Involving Me"],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setFilterTab(k)}
              className={`px-4 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all cursor-pointer ${
                filterTab === k
                  ? "bg-primary text-white shadow-[0_2px_8px_rgba(79,70,229,0.28)]"
                  : "bg-surface border border-black/[0.06] text-muted-foreground hover:text-foreground"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <div className="relative flex-1 sm:w-48">
            <Search className="absolute left-3.5 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search expenses..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 rounded-full"
            />
          </div>
          <Select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="w-40 rounded-full"
          >
            <option value="all">All Categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {/* Expense List */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={Receipt}
          title="No expenses yet"
          description="Add your first shared expense to start tracking group balances."
          action={<Button onClick={openAddModal}>Add Expense</Button>}
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((exp) => (
            <Card
              key={exp.id}
              interactive
              className="group"
            >
              <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div
                  onClick={() => setViewingExpense(exp)}
                  className="flex items-start gap-3 min-w-0 cursor-pointer flex-1"
                >
                  <UserAvatar
                    name={exp.paidBy.name}
                    image={exp.paidBy.image}
                    size="md"
                  />
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-sm">{exp.title}</p>
                      <Badge variant="secondary">{exp.categoryName}</Badge>
                      <Badge variant="outline">{exp.splitMethod}</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Paid by{" "}
                      <span className="font-medium text-foreground">
                        {exp.paidBy.name}
                      </span>{" "}
                      on {new Date(exp.expenseDate).toLocaleDateString()} ·{" "}
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3 w-3" />
                        {exp.participants.length} split
                      </span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-2">
                  <div className="text-right mr-1">
                    <p className="text-base font-bold">
                      {formatMoney(exp.amountMinor, exp.currency)}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-muted-foreground hover:text-primary"
                    title="View details"
                    onClick={() => setViewingExpense(exp)}
                  >
                    <Eye className="h-4 w-4" />
                  </Button>
                  {exp.canManage && (
                    <>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-muted-foreground hover:text-primary"
                        title="Edit expense"
                        onClick={() => openEditModal(exp)}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-muted-foreground hover:text-danger"
                        title="Delete expense"
                        onClick={() => setDeleteId(exp.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* View Expense Details Dialog */}
      <Dialog
        open={Boolean(viewingExpense)}
        onOpenChange={(open) => !open && setViewingExpense(null)}
      >
        <DialogContent className="max-w-lg">
          {viewingExpense && (
            <>
              <DialogHeader>
                <DialogTitle>{viewingExpense.title}</DialogTitle>
                <DialogDescription>
                  Paid by {viewingExpense.paidBy.name} on{" "}
                  {new Date(viewingExpense.expenseDate).toLocaleDateString()}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4">
                <div className="flex items-center justify-between rounded-xl border border-border bg-surface-muted/40 p-4">
                  <div>
                    <p className="text-xs text-muted-foreground">Total Amount</p>
                    <p className="text-2xl font-bold text-foreground">
                      {formatMoney(
                        viewingExpense.amountMinor,
                        viewingExpense.currency
                      )}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <Badge variant="secondary">
                      {viewingExpense.categoryName}
                    </Badge>
                    <Badge variant="outline">
                      {viewingExpense.splitMethod} split
                    </Badge>
                  </div>
                </div>

                {viewingExpense.description && (
                  <div className="text-sm text-muted-foreground rounded-xl border border-border p-3">
                    {viewingExpense.description}
                  </div>
                )}

                <div className="space-y-2">
                  <Label className="text-xs uppercase tracking-wider text-muted-foreground">
                    Split Breakdown ({viewingExpense.participants.length})
                  </Label>
                  <div className="divide-y divide-border rounded-xl border border-border">
                    {viewingExpense.participants.map((p) => (
                      <div
                        key={p.userId}
                        className="flex items-center justify-between p-3 text-sm"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <UserAvatar
                            name={p.user.name}
                            image={p.user.image}
                            size="xs"
                          />
                          <span className="font-medium truncate">
                            {p.user.name}
                          </span>
                          {p.sharePercentage !== null && (
                            <span className="text-xs text-muted-foreground">
                              ({(p.sharePercentage / 100).toFixed(1)}%)
                            </span>
                          )}
                          {p.shareUnits !== null && (
                            <span className="text-xs text-muted-foreground">
                              ({p.shareUnits} shares)
                            </span>
                          )}
                        </div>
                        <span className="font-semibold">
                          {formatMoney(
                            p.shareAmountMinor,
                            viewingExpense.currency
                          )}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {viewingExpense.canManage ? (
                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => openEditModal(viewingExpense)}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit Expense
                    </Button>
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => setDeleteId(viewingExpense.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </Button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 rounded-xl bg-surface-muted/60 px-3 py-2 text-xs text-muted-foreground">
                    <Lock className="h-3.5 w-3.5 shrink-0" />
                    View only — only the expense creator or trip owner can edit
                    or delete this expense.
                  </div>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Add / Edit Expense Dialog */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>
              {editingExpense ? "Edit Expense" : "Add Shared Expense"}
            </DialogTitle>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveExpense.mutate();
            }}
            className="space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Title</Label>
                <Input
                  placeholder="Dinner at Glenary's"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>Amount ({currency})</Label>
                <Input
                  type="number"
                  step="0.01"
                  min="0.01"
                  placeholder="2400"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label>Category</Label>
                <Select
                  value={categoryName}
                  onChange={(e) => setCategoryName(e.target.value)}
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Date</Label>
                <Input
                  type="date"
                  value={expenseDate}
                  onChange={(e) => setExpenseDate(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Paid By</Label>
                <Select
                  value={paidById}
                  onChange={(e) => setPaidById(e.target.value)}
                >
                  {members.map((m) => (
                    <option key={m.userId} value={m.userId}>
                      {m.name}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Split Method</Label>
              <div className="grid grid-cols-4 gap-1.5">
                {(["equal", "unequal", "percentage", "shares"] as const).map(
                  (method) => (
                    <button
                      key={method}
                      type="button"
                      onClick={() => setSplitMethod(method)}
                      className={`rounded-xl border px-2 py-2 text-xs font-medium capitalize cursor-pointer ${
                        splitMethod === method
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-border text-muted-foreground"
                      }`}
                    >
                      {method}
                    </button>
                  )
                )}
              </div>
            </div>

            <div className="space-y-2">
              <Label>Participants</Label>
              <div className="max-h-48 overflow-y-auto space-y-2 rounded-xl border border-border p-3">
                {members.map((m) => {
                  const checked = selectedIds.includes(m.userId);
                  return (
                    <div
                      key={m.userId}
                      className="flex items-center justify-between gap-2"
                    >
                      <label className="flex items-center gap-2 text-sm cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checked}
                          className="accent-primary"
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedIds((prev) => [...prev, m.userId]);
                            } else {
                              setSelectedIds((prev) =>
                                prev.filter((id) => id !== m.userId)
                              );
                            }
                          }}
                        />
                        <span>{m.name}</span>
                      </label>
                      {checked && splitMethod !== "equal" && (
                        <Input
                          type="number"
                          step={splitMethod === "shares" ? "1" : "0.01"}
                          min="0"
                          placeholder={
                            splitMethod === "unequal"
                              ? currency
                              : splitMethod === "percentage"
                                ? "%"
                                : "Shares"
                          }
                          value={customValues[m.userId] ?? ""}
                          onChange={(e) =>
                            setCustomValues((prev) => ({
                              ...prev,
                              [m.userId]: e.target.value,
                            }))
                          }
                          className="h-8 w-28 text-xs"
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Notes (optional)</Label>
              <Textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Any extra details..."
              />
            </div>

            <Button
              type="submit"
              className="w-full"
              disabled={saveExpense.isPending}
            >
              {saveExpense.isPending && (
                <Loader2 className="h-4 w-4 animate-spin" />
              )}
              {saveExpense.isPending
                ? "Saving..."
                : editingExpense
                  ? "Update Expense"
                  : "Save Expense"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmationDialog
        open={Boolean(deleteId)}
        onOpenChange={(open) => !open && setDeleteId(null)}
        title="Delete this expense?"
        description="This will remove the expense from trip balances and record an audit log."
        confirmLabel="Delete Expense"
        loading={deleteExpense.isPending}
        onConfirm={() => {
          if (deleteId) deleteExpense.mutate(deleteId);
        }}
      />
    </div>
  );
}
