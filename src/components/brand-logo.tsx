import Link from "next/link";
import { Compass } from "lucide-react";
import { cn } from "@/lib/utils";

export function BrandLogo({
  href = "/",
  className,
}: {
  href?: string;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={cn("inline-flex items-center gap-2.5 group", className)}
    >
      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-white shadow-sm group-hover:bg-primary-hover transition-colors">
        <Compass className="h-5 w-5" />
      </div>
      <span className="text-lg font-bold tracking-tight text-foreground">
        Trip<span className="text-primary">Sync</span>
      </span>
    </Link>
  );
}
