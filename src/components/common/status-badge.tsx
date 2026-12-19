import { Badge } from "@/components/ui/badge";

const STATUS_MAP: Record<
  string,
  {
    label: string;
    variant: "default" | "secondary" | "success" | "warning" | "danger" | "outline";
  }
> = {
  planning: { label: "Planning", variant: "secondary" },
  upcoming: { label: "Upcoming", variant: "default" },
  ongoing: { label: "Ongoing", variant: "success" },
  completed: { label: "Completed", variant: "outline" },
  archived: { label: "Archived", variant: "secondary" },
  pending: { label: "Pending", variant: "warning" },
  partially_settled: { label: "Partial", variant: "warning" },
  rejected: { label: "Rejected", variant: "danger" },
  disputed: { label: "Disputed", variant: "danger" },
  approved: { label: "Approved", variant: "success" },
  owner: { label: "Owner", variant: "default" },
  admin: { label: "Admin", variant: "warning" },
  editor: { label: "Editor", variant: "success" },
  member: { label: "Member", variant: "secondary" },
};

export function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_MAP[status.toLowerCase()] ?? {
    label: status,
    variant: "secondary" as const,
  };
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
}
