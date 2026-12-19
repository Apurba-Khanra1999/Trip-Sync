"use client";

import { use, useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Bus,
  Download,
  FileText,
  Hotel,
  Loader2,
  Plane,
  Receipt,
  ShieldCheck,
  Train,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/common/empty-state";
import { Skeleton } from "@/components/ui/skeleton";

const DOC_CATEGORIES = [
  { id: "flight_ticket", label: "Flight Ticket", icon: Plane, color: "bg-sky-500/10 text-sky-600" },
  { id: "train_ticket", label: "Train Ticket", icon: Train, color: "bg-indigo-500/10 text-indigo-600" },
  { id: "hotel", label: "Hotel Confirmation", icon: Hotel, color: "bg-violet-500/10 text-violet-600" },
  { id: "bus_ticket", label: "Bus Ticket", icon: Bus, color: "bg-amber-500/10 text-amber-600" },
  { id: "insurance", label: "Travel Insurance", icon: ShieldCheck, color: "bg-emerald-500/10 text-emerald-600" },
  { id: "receipt", label: "Booking Receipt", icon: Receipt, color: "bg-rose-500/10 text-rose-600" },
  { id: "other", label: "Other", icon: FileText, color: "bg-slate-500/10 text-slate-600" },
] as const;

export default function DocumentsPage({
  params,
}: {
  params: Promise<{ tripId: string }>;
}) {
  const { tripId } = use(params);
  const queryClient = useQueryClient();

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("flight_ticket");
  const [file, setFile] = useState<File | null>(null);
  const [filterCat, setFilterCat] = useState("all");

  const { data, isLoading } = useQuery({
    queryKey: ["trip-documents", tripId],
    queryFn: async () => {
      const res = await fetch(`/api/trips/${tripId}/documents`);
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
  });

  const uploadDoc = useMutation({
    mutationFn: async () => {
      if (!file) throw new Error("Select a file first");
      const form = new FormData();
      form.append("file", file);
      form.append("title", title.trim() || file.name);
      form.append("category", category);

      const res = await fetch(`/api/trips/${tripId}/documents`, {
        method: "POST",
        body: form,
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Upload failed");
      return json;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["trip-documents", tripId] });
      setTitle("");
      setFile(null);
      toast.success("Document uploaded securely!");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteDoc = useMutation({
    mutationFn: async (docId: string) => {
      const res = await fetch(`/api/trips/${tripId}/documents/${docId}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Delete failed");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["trip-documents", tripId] });
      toast.success("Document deleted");
    },
  });

  const docs = useMemo(() => {
    const list = data?.documents ?? [];
    if (filterCat === "all") return list;
    return list.filter((d: { category: string }) => d.category === filterCat);
  }, [data?.documents, filterCat]);

  if (isLoading) return <Skeleton className="h-80 w-full" />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Trip Documents</h1>
        <p className="text-sm text-muted-foreground">
          Store tickets, hotel confirmations, insurance, and receipts privately.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Upload Document</CardTitle>
          <CardDescription>
            Supported formats: PDF, PNG, JPG, WEBP, TXT, CSV (up to 10 MB)
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              uploadDoc.mutate();
            }}
            className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
          >
            <div className="space-y-1.5">
              <Label>Document Title</Label>
              <Input
                placeholder="Rajdhani Express Ticket"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Category</Label>
              <Select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {DOC_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>File</Label>
              <Input
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.csv"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                required
              />
            </div>
            <Button type="submit" disabled={uploadDoc.isPending}>
              {uploadDoc.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Upload className="h-4 w-4" />
              )}
              {uploadDoc.isPending ? "Uploading..." : "Upload"}
            </Button>
          </form>
        </CardContent>
      </Card>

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
          All ({(data?.documents ?? []).length})
        </button>
        {DOC_CATEGORIES.map((c) => (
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

      {docs.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No documents found"
          description="Upload flight tickets, hotel vouchers, or receipts for everyone to access."
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
          {docs.map(
            (doc: {
              id: string;
              title: string;
              category: string;
              fileName: string;
              fileSize: number;
              uploaderName: string;
              createdAt: string;
            }) => {
              const catMeta =
                DOC_CATEGORIES.find((c) => c.id === doc.category) ??
                DOC_CATEGORIES[6];
              const CatIcon = catMeta.icon;

              return (
                <Card
                  key={doc.id}
                  className="hover:-translate-y-0.5 hover:shadow-md transition-all"
                >
                  <CardContent className="p-4 sm:p-5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`h-11 w-11 rounded-2xl flex items-center justify-center shrink-0 ${catMeta.color}`}
                      >
                        <CatIcon className="h-5 w-5" />
                      </div>
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2">
                          <p className="font-semibold text-sm truncate">
                            {doc.title}
                          </p>
                          <Badge variant="secondary">{catMeta.label}</Badge>
                        </div>
                        <p className="text-xs text-muted-foreground truncate">
                          {doc.fileName} · {(doc.fileSize / 1024).toFixed(1)} KB
                          · {doc.uploaderName}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <a
                        href={`/api/trips/${tripId}/documents/${doc.id}/download`}
                      >
                        <Button
                          variant="outline"
                          size="icon"
                          title="Download"
                        >
                          <Download className="h-4 w-4" />
                        </Button>
                      </a>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-muted-foreground hover:text-danger"
                        onClick={() => deleteDoc.mutate(doc.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            }
          )}
        </div>
      )}
    </div>
  );
}
