"use client";

import { use, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Building2,
  Car,
  HeartPulse,
  Hotel,
  Loader2,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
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
import { Skeleton } from "@/components/ui/skeleton";

const VAULT_CATEGORIES = [
  { id: "emergency", label: "Emergency", icon: ShieldAlert, badge: "bg-rose-50 text-rose-600" },
  { id: "medical", label: "Medical", icon: HeartPulse, badge: "bg-red-50 text-red-600" },
  { id: "embassy", label: "Embassy", icon: Building2, badge: "bg-indigo-50 text-indigo-600" },
  { id: "transport", label: "Transport", icon: Car, badge: "bg-sky-50 text-sky-600" },
  { id: "accommodation", label: "Hotel / Stay", icon: Hotel, badge: "bg-violet-50 text-violet-600" },
  { id: "insurance", label: "Insurance", icon: ShieldCheck, badge: "bg-emerald-50 text-emerald-600" },
  { id: "other", label: "Other", icon: Sparkles, badge: "bg-slate-100 text-slate-600" },
] as const;

interface EmergencyContact {
  id: string;
  name: string;
  category: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  notes: string | null;
  isPrimary: boolean;
}

export default function EmergencyVaultPage({
  params,
}: {
  params: Promise<{ tripId: string }>;
}) {
  const { tripId } = use(params);
  const queryClient = useQueryClient();

  const [filterCat, setFilterCat] = useState("all");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<EmergencyContact | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [category, setCategory] = useState("emergency");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [isPrimary, setIsPrimary] = useState(false);

  const { data, isLoading } = useQuery<{
    contacts: EmergencyContact[];
    isOwner: boolean;
  }>({
    queryKey: ["trip-vault", tripId],
    queryFn: async () => {
      const res = await fetch(`/api/trips/${tripId}/emergency-vault`);
      if (!res.ok) throw new Error("Failed to load vault");
      return res.json();
    },
  });

  function openAdd() {
    setEditing(null);
    setName("");
    setCategory("emergency");
    setPhone("");
    setEmail("");
    setAddress("");
    setNotes("");
    setIsPrimary(false);
    setFormOpen(true);
  }

  function openEdit(c: EmergencyContact) {
    setEditing(c);
    setName(c.name);
    setCategory(c.category);
    setPhone(c.phone || "");
    setEmail(c.email || "");
    setAddress(c.address || "");
    setNotes(c.notes || "");
    setIsPrimary(c.isPrimary);
    setFormOpen(true);
  }

  const saveContact = useMutation({
    mutationFn: async () => {
      const url = editing
        ? `/api/trips/${tripId}/emergency-vault/${editing.id}`
        : `/api/trips/${tripId}/emergency-vault`;
      const res = await fetch(url, {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          category,
          phone: phone.trim() || undefined,
          email: email.trim() || undefined,
          address: address.trim() || undefined,
          notes: notes.trim() || undefined,
          isPrimary,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to save contact");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["trip-vault", tripId] });
      setFormOpen(false);
      toast.success(editing ? "Contact updated!" : "Emergency contact added!");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteContact = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/trips/${tripId}/emergency-vault/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to delete contact");
    },
    onSuccess: () => {
      setDeleteId(null);
      queryClient.invalidateQueries({ queryKey: ["trip-vault", tripId] });
      toast.success("Contact removed");
    },
  });

  const contacts = useMemo(() => {
    const list = data?.contacts ?? [];
    if (filterCat === "all") return list;
    return list.filter((c) => c.category === filterCat);
  }, [data?.contacts, filterCat]);

  if (isLoading) return <Skeleton className="h-96 w-full" />;

  const isOwner = Boolean(data?.isOwner);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Emergency Information Vault
          </h1>
          <p className="text-sm text-muted-foreground">
            {isOwner
              ? "Store emergency helplines, hospitals, embassies, and key travel contacts."
              : "Quick-access emergency and travel contacts maintained by your trip owner."}
          </p>
        </div>
        {isOwner && (
          <Button onClick={openAdd}>
            <Plus className="h-4 w-4" />
            Add Contact
          </Button>
        )}
      </div>

      {/* Category Filter Pills */}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
        <button
          type="button"
          onClick={() => setFilterCat("all")}
          className={`px-4 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all cursor-pointer ${
            filterCat === "all"
              ? "bg-primary text-white shadow-xs"
              : "bg-surface border border-black/[0.06] text-muted-foreground hover:text-foreground"
          }`}
        >
          All ({(data?.contacts ?? []).length})
        </button>
        {VAULT_CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setFilterCat(c.id)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all cursor-pointer ${
              filterCat === c.id
                ? "bg-primary text-white shadow-xs"
                : "bg-surface border border-black/[0.06] text-muted-foreground hover:text-foreground"
            }`}
          >
            <c.icon className="h-3.5 w-3.5" />
            {c.label}
          </button>
        ))}
      </div>

      {contacts.length === 0 ? (
        <EmptyState
          icon={ShieldAlert}
          title="No emergency contacts saved"
          description={
            isOwner
              ? "Add local emergency numbers, hospital details, or travel coordinator contacts."
              : "Your trip owner hasn't added any emergency contacts yet."
          }
          action={
            isOwner ? (
              <Button onClick={openAdd}>Add Emergency Contact</Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {contacts.map((c) => {
            const meta =
              VAULT_CATEGORIES.find((cat) => cat.id === c.category) ??
              VAULT_CATEGORIES[6];
            const CatIcon = meta.icon;

            return (
              <Card
                key={c.id}
                className={`hover:-translate-y-0.5 hover:shadow-md transition-all ${
                  c.isPrimary ? "ring-1 ring-rose-500/30 bg-rose-50/20" : ""
                }`}
              >
                <CardContent className="p-5 space-y-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`h-11 w-11 rounded-2xl flex items-center justify-center shrink-0 ${meta.badge}`}
                      >
                        <CatIcon className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h3 className="text-base font-semibold truncate">
                            {c.name}
                          </h3>
                          {c.isPrimary && (
                            <Badge variant="danger" className="gap-1">
                              <Star className="h-2.5 w-2.5" />
                              Primary
                            </Badge>
                          )}
                        </div>
                        <Badge variant="secondary" className="mt-1">
                          {meta.label}
                        </Badge>
                      </div>
                    </div>

                    {isOwner && (
                      <div className="flex items-center gap-1 shrink-0">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-muted-foreground hover:text-primary"
                          onClick={() => openEdit(c)}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-muted-foreground hover:text-danger"
                          onClick={() => setDeleteId(c.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    )}
                  </div>

                  {c.notes && (
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {c.notes}
                    </p>
                  )}

                  <div className="flex flex-wrap gap-2 pt-1">
                    {c.phone && (
                      <a
                        href={`tel:${c.phone}`}
                        className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary hover:bg-primary hover:text-white transition-colors"
                      >
                        <Phone className="h-3.5 w-3.5" />
                        {c.phone}
                      </a>
                    )}
                    {c.email && (
                      <a
                        href={`mailto:${c.email}`}
                        className="inline-flex items-center gap-1.5 rounded-full bg-surface-muted px-3 py-1.5 text-xs font-medium text-foreground hover:bg-border/60 transition-colors"
                      >
                        <Mail className="h-3.5 w-3.5" />
                        {c.email}
                      </a>
                    )}
                    {c.address && (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-muted px-3 py-1.5 text-xs text-muted-foreground">
                        <MapPin className="h-3.5 w-3.5 shrink-0" />
                        {c.address}
                      </span>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Add / Edit Contact Dialog */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editing ? "Edit Emergency Contact" : "Add Emergency Contact"}
            </DialogTitle>
            <DialogDescription>
              All trip members can view these contacts in an emergency.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveContact.mutate();
            }}
            className="space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Contact Name</Label>
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="City General Hospital"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>Category</Label>
                <Select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  {VAULT_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Phone Number</Label>
                <Input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 112"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Email (optional)</Label>
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="help@example.com"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Address / Location (optional)</Label>
              <Input
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Mall Road, Darjeeling"
              />
            </div>

            <div className="space-y-1.5">
              <Label>Notes (optional)</Label>
              <Textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="24/7 emergency desk, policy number..."
              />
            </div>

            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={isPrimary}
                onChange={(e) => setIsPrimary(e.target.checked)}
                className="h-4 w-4 accent-primary"
              />
              Mark as Primary Emergency Contact
            </label>

            <Button
              type="submit"
              className="w-full"
              disabled={saveContact.isPending}
            >
              {saveContact.isPending && (
                <Loader2 className="h-4 w-4 animate-spin" />
              )}
              {saveContact.isPending
                ? "Saving..."
                : editing
                  ? "Update Contact"
                  : "Save Contact"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmationDialog
        open={Boolean(deleteId)}
        onOpenChange={(open) => !open && setDeleteId(null)}
        title="Remove this emergency contact?"
        description="Members will no longer see this contact in the trip vault."
        confirmLabel="Remove"
        loading={deleteContact.isPending}
        onConfirm={() => {
          if (deleteId) deleteContact.mutate(deleteId);
        }}
      />
    </div>
  );
}
