"use client";

import { use, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Backpack,
  Calendar,
  Check,
  CheckCircle2,
  Circle,
  ClipboardList,
  FileText,
  Loader2,
  Package,
  Pencil,
  Plus,
  Sparkles,
  Ticket,
  Trash2,
  Truck,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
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

const TASK_CATEGORIES = [
  { id: "packing", label: "Item to Bring", icon: Backpack, badge: "bg-indigo-50 text-indigo-600" },
  { id: "booking", label: "Booking", icon: Ticket, badge: "bg-sky-50 text-sky-600" },
  { id: "logistics", label: "Logistics", icon: Truck, badge: "bg-amber-50 text-amber-600" },
  { id: "documents", label: "Documents", icon: FileText, badge: "bg-emerald-50 text-emerald-600" },
  { id: "gear", label: "Gear & Tech", icon: Package, badge: "bg-violet-50 text-violet-600" },
  { id: "other", label: "Other", icon: Sparkles, badge: "bg-slate-100 text-slate-600" },
] as const;

interface AssigneeItem {
  userId: string;
  name: string;
  image: string | null;
}

interface ResponsibilityItem {
  id: string;
  title: string;
  category: string;
  notes: string | null;
  dueDate: string | null;
  isCompleted: boolean;
  assignedToId: string | null;
  assignAllMembers: boolean;
  assignees: AssigneeItem[];
}

interface MemberItem {
  userId: string;
  name: string;
  image: string | null;
  role: string;
}

export default function ResponsibilitiesPage({
  params,
}: {
  params: Promise<{ tripId: string }>;
}) {
  const { tripId } = use(params);
  const queryClient = useQueryClient();

  const [filterTab, setFilterTab] = useState<
    "all" | "mine" | "pending" | "completed"
  >("all");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ResponsibilityItem | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("packing");
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([]);
  const [assignAllMembers, setAssignAllMembers] = useState(false);
  const [dueDate, setDueDate] = useState("");
  const [notes, setNotes] = useState("");

  const { data, isLoading } = useQuery<{
    tasks: ResponsibilityItem[];
    members: MemberItem[];
    isOwner: boolean;
    currentUserId: string;
  }>({
    queryKey: ["trip-responsibilities", tripId],
    queryFn: async () => {
      const res = await fetch(`/api/trips/${tripId}/responsibilities`);
      if (!res.ok) throw new Error("Failed to load responsibilities");
      return res.json();
    },
  });

  const members = data?.members ?? [];
  const isOwner = Boolean(data?.isOwner);
  const currentUserId = data?.currentUserId || "";

  function openAdd() {
    setEditing(null);
    setTitle("");
    setCategory("packing");
    setAssignAllMembers(false);
    setSelectedMemberIds(members[0]?.userId ? [members[0].userId] : []);
    setDueDate("");
    setNotes("");
    setFormOpen(true);
  }

  function openEdit(t: ResponsibilityItem) {
    setEditing(t);
    setTitle(t.title);
    setCategory(t.category);
    setAssignAllMembers(Boolean(t.assignAllMembers));
    setSelectedMemberIds(
      t.assignAllMembers
        ? members.map((m) => m.userId)
        : t.assignees.map((a) => a.userId)
    );
    setDueDate(t.dueDate ? new Date(t.dueDate).toISOString().slice(0, 10) : "");
    setNotes(t.notes || "");
    setFormOpen(true);
  }

  function toggleAllMembers() {
    if (assignAllMembers) {
      setAssignAllMembers(false);
      setSelectedMemberIds([]);
    } else {
      setAssignAllMembers(true);
      setSelectedMemberIds(members.map((m) => m.userId));
    }
  }

  function toggleMember(userId: string) {
    const next = selectedMemberIds.includes(userId)
      ? selectedMemberIds.filter((id) => id !== userId)
      : [...selectedMemberIds, userId];
    setSelectedMemberIds(next);
    setAssignAllMembers(members.length > 0 && next.length === members.length);
  }

  const saveTask = useMutation({
    mutationFn: async () => {
      const url = editing
        ? `/api/trips/${tripId}/responsibilities/${editing.id}`
        : `/api/trips/${tripId}/responsibilities`;
      const res = await fetch(url, {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          category,
          assignedToIds: selectedMemberIds,
          assignAllMembers,
          dueDate: dueDate || null,
          notes: notes.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to save assignment");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["trip-responsibilities", tripId],
      });
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      setFormOpen(false);
      toast.success(
        editing ? "Assignment updated!" : "Responsibility assigned!"
      );
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const toggleComplete = useMutation({
    mutationFn: async (input: { taskId: string; isCompleted: boolean }) => {
      const res = await fetch(
        `/api/trips/${tripId}/responsibilities/${input.taskId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ isCompleted: input.isCompleted }),
        }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to update status");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["trip-responsibilities", tripId],
      });
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteTask = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/trips/${tripId}/responsibilities/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to delete");
    },
    onSuccess: () => {
      setDeleteId(null);
      queryClient.invalidateQueries({
        queryKey: ["trip-responsibilities", tripId],
      });
      toast.success("Assignment removed");
    },
  });

  const allTasks = data?.tasks ?? [];
  const filteredTasks = useMemo(() => {
    return allTasks.filter((t) => {
      if (filterTab === "mine") {
        return (
          t.assignAllMembers ||
          t.assignees.some((a) => a.userId === currentUserId) ||
          t.assignedToId === currentUserId
        );
      }
      if (filterTab === "pending") return !t.isCompleted;
      if (filterTab === "completed") return t.isCompleted;
      return true;
    });
  }, [allTasks, filterTab, currentUserId]);

  const completedCount = allTasks.filter((t) => t.isCompleted).length;
  const pct =
    allTasks.length > 0
      ? Math.round((completedCount / allTasks.length) * 100)
      : 0;

  if (isLoading) return <Skeleton className="h-96 w-full" />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Responsibilities & Packing Tasks
          </h1>
          <p className="text-sm text-muted-foreground">
            {isOwner
              ? "Assign items to bring and group responsibilities to trip members."
              : "Check what you're responsible for bringing or organizing."}
          </p>
        </div>
        {isOwner && (
          <Button onClick={openAdd}>
            <Plus className="h-4 w-4" />
            Assign Task
          </Button>
        )}
      </div>

      {/* Progress Strip */}
      <Card>
        <CardContent className="p-4 sm:p-5 space-y-2.5">
          <div className="flex items-center justify-between text-sm">
            <span className="font-semibold flex items-center gap-2">
              <ClipboardList className="h-4 w-4 text-primary" />
              Preparation Progress
            </span>
            <span className="text-muted-foreground tabular-nums">
              <strong className="text-foreground">{completedCount}</strong> of{" "}
              {allTasks.length} completed ({pct}%)
            </span>
          </div>
          <Progress value={pct} indicatorClassName="bg-success" />
        </CardContent>
      </Card>

      {/* Filter Pills */}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {(
          isOwner
            ? ([
                ["all", "All Tasks"],
                ["mine", "Assigned to Me"],
                ["pending", "Pending"],
                ["completed", "Completed"],
              ] as const)
            : ([
                ["all", "My Tasks"],
                ["pending", "Pending"],
                ["completed", "Completed"],
              ] as const)
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setFilterTab(k)}
            className={`px-4 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all cursor-pointer ${
              filterTab === k
                ? "bg-primary text-white shadow-xs"
                : "bg-surface border border-black/[0.06] text-muted-foreground hover:text-foreground"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {filteredTasks.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No responsibilities found"
          description={
            isOwner
              ? "Assign packing items, gear, or logistics tasks to your travel crew."
              : "No tasks match this filter right now."
          }
          action={
            isOwner ? (
              <Button onClick={openAdd}>Assign First Task</Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4">
          {filteredTasks.map((task) => {
            const meta =
              TASK_CATEGORIES.find((c) => c.id === task.category) ??
              TASK_CATEGORIES[5];
            const CatIcon = meta.icon;
            const isAssignedToMe =
              task.assignAllMembers ||
              task.assignees.some((a) => a.userId === currentUserId) ||
              task.assignedToId === currentUserId;
            const canToggle = isOwner || isAssignedToMe;

            return (
              <Card
                key={task.id}
                className={`transition-all hover:-translate-y-0.5 hover:shadow-md ${
                  task.isCompleted ? "opacity-75 bg-surface-muted/40" : ""
                }`}
              >
                <CardContent className="p-4 sm:p-5 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div
                        className={`h-10 w-10 rounded-2xl flex items-center justify-center shrink-0 ${meta.badge}`}
                      >
                        <CatIcon className="h-4.5 w-4.5" />
                      </div>
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h3
                            className={`text-sm sm:text-base font-semibold ${
                              task.isCompleted
                                ? "line-through text-muted-foreground"
                                : ""
                            }`}
                          >
                            {task.title}
                          </h3>
                        </div>
                        <Badge variant="secondary">{meta.label}</Badge>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={!canToggle || toggleComplete.isPending}
                        onClick={() =>
                          canToggle &&
                          toggleComplete.mutate({
                            taskId: task.id,
                            isCompleted: !task.isCompleted,
                          })
                        }
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                          canToggle ? "cursor-pointer" : "cursor-default"
                        } ${
                          task.isCompleted
                            ? "bg-success/15 text-success"
                            : "bg-surface-muted text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        {task.isCompleted ? (
                          <>
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Done
                          </>
                        ) : (
                          <>
                            <Circle className="h-3.5 w-3.5" />
                            Pending
                          </>
                        )}
                      </button>

                      {isOwner && (
                        <>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-primary"
                            onClick={() => openEdit(task)}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-danger"
                            onClick={() => setDeleteId(task.id)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </>
                      )}
                    </div>
                  </div>

                  {task.notes && (
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {task.notes}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="flex -space-x-2 shrink-0">
                        {task.assignees.slice(0, 4).map((a) => (
                          <UserAvatar
                            key={a.userId}
                            name={a.name}
                            image={a.image}
                            size="xs"
                            className="ring-2 ring-surface"
                          />
                        ))}
                        {task.assignees.length > 4 && (
                          <span className="h-6 w-6 rounded-full bg-surface-muted border border-border text-[10px] font-semibold flex items-center justify-center ring-2 ring-surface">
                            +{task.assignees.length - 4}
                          </span>
                        )}
                      </div>
                      <span className="font-medium text-foreground truncate">
                        {task.assignAllMembers
                          ? `All Members (${task.assignees.length})`
                          : task.assignees.length === 1
                            ? `${task.assignees[0].name}${
                                task.assignees[0].userId === currentUserId
                                  ? " (You)"
                                  : ""
                              }`
                            : task.assignees.length <= 3
                              ? task.assignees
                                  .map((a) =>
                                    a.userId === currentUserId
                                      ? "You"
                                      : a.name.split(" ")[0]
                                  )
                                  .join(", ")
                              : `${task.assignees
                                  .slice(0, 2)
                                  .map((a) =>
                                    a.userId === currentUserId
                                      ? "You"
                                      : a.name.split(" ")[0]
                                  )
                                  .join(", ")} +${task.assignees.length - 2}`}
                      </span>
                    </div>
                    {task.dueDate && (
                      <span className="inline-flex items-center gap-1 text-muted-foreground">
                        <Calendar className="h-3 w-3" />
                        Due {new Date(task.dueDate).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Assign / Edit Task Dialog (Owner Only) */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editing ? "Edit Responsibility" : "Assign Responsibility"}
            </DialogTitle>
            <DialogDescription>
              Assign an item to bring or a task for a member to handle.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveTask.mutate();
            }}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label>Task or Item to Bring</Label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Bring First-Aid Kit & Power Bank"
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Category</Label>
                <Select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  {TASK_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Due Date (optional)</Label>
                <Input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label>
                  Assign to Members{" "}
                  <span className="text-xs font-normal text-muted-foreground">
                    (
                    {assignAllMembers
                      ? `All ${members.length}`
                      : `${selectedMemberIds.length} selected`}
                    )
                  </span>
                </Label>
                <button
                  type="button"
                  onClick={toggleAllMembers}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-all cursor-pointer ${
                    assignAllMembers
                      ? "bg-primary text-white shadow-xs"
                      : "bg-surface-muted text-foreground hover:bg-surface-muted/80"
                  }`}
                >
                  <Users className="h-3.5 w-3.5" />
                  All Members
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto p-0.5">
                {members.map((m) => {
                  const selected =
                    assignAllMembers || selectedMemberIds.includes(m.userId);
                  return (
                    <button
                      key={m.userId}
                      type="button"
                      onClick={() => toggleMember(m.userId)}
                      className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs transition-all cursor-pointer ${
                        selected
                          ? "border-primary bg-primary/8 text-foreground font-medium"
                          : "border-border bg-surface hover:bg-surface-muted/60 text-muted-foreground"
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <UserAvatar
                          name={m.name}
                          image={m.image}
                          size="xs"
                        />
                        <span className="truncate">
                          {m.name}
                          {m.userId === currentUserId ? " (You)" : ""}
                        </span>
                      </span>
                      <span
                        className={`h-4 w-4 rounded-full flex items-center justify-center shrink-0 ${
                          selected
                            ? "bg-primary text-white"
                            : "border border-border bg-surface"
                        }`}
                      >
                        {selected && <Check className="h-2.5 w-2.5" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Notes (optional)</Label>
              <Textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Any specific instructions..."
              />
            </div>

            <Button
              type="submit"
              className="w-full"
              disabled={
                saveTask.isPending ||
                (!assignAllMembers && selectedMemberIds.length === 0)
              }
            >
              {saveTask.isPending && (
                <Loader2 className="h-4 w-4 animate-spin" />
              )}
              {saveTask.isPending
                ? "Saving..."
                : editing
                  ? "Update Assignment"
                  : assignAllMembers
                    ? "Assign to All Members"
                    : selectedMemberIds.length > 1
                      ? `Assign to ${selectedMemberIds.length} Members`
                      : "Assign to Member"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmationDialog
        open={Boolean(deleteId)}
        onOpenChange={(open) => !open && setDeleteId(null)}
        title="Remove this assignment?"
        description="This responsibility will be removed from the trip checklist."
        confirmLabel="Remove"
        loading={deleteTask.isPending}
        onConfirm={() => {
          if (deleteId) deleteTask.mutate(deleteId);
        }}
      />
    </div>
  );
}
