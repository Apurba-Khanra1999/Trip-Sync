"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BarChart3,
  CalendarDays,
  ClipboardList,
  FileText,
  LayoutDashboard,
  MessageSquare,
  Receipt,
  Settings,
  ShieldAlert,
  Users,
  Vote,
  Wallet,
} from "lucide-react";
import { cn } from "@/lib/utils";

export function TripNav({ tripId }: { tripId: string }) {
  const pathname = usePathname();
  const base = `/dashboard/trips/${tripId}`;

  const tabs = [
    { href: base, label: "Overview", icon: LayoutDashboard, exact: true },
    { href: `${base}/itinerary`, label: "Itinerary", icon: CalendarDays },
    { href: `${base}/polls`, label: "Polls", icon: Vote },
    { href: `${base}/expenses`, label: "Expenses", icon: Receipt },
    { href: `${base}/balances`, label: "Balances", icon: Wallet },
    { href: `${base}/chat`, label: "Chat", icon: MessageSquare },
    { href: `${base}/members`, label: "Members", icon: Users },
    { href: `${base}/documents`, label: "Documents", icon: FileText },
    { href: `${base}/tasks`, label: "Tasks", icon: ClipboardList },
    { href: `${base}/vault`, label: "Vault", icon: ShieldAlert },
    { href: `${base}/analytics`, label: "Analytics", icon: BarChart3 },
    { href: `${base}/activity`, label: "Activity", icon: Activity },
    { href: `${base}/settings`, label: "Settings", icon: Settings },
  ];

  return (
    <div className="mb-6 -mx-4 px-4 sm:-mx-6 sm:px-6 border-b border-black/[0.06] apple-glass">
      <nav className="flex gap-1.5 overflow-x-auto no-scrollbar py-2.5">
        {tabs.map((tab) => {
          const active = tab.exact
            ? pathname === tab.href
            : pathname === tab.href || pathname.startsWith(tab.href + "/");
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs sm:text-sm font-medium whitespace-nowrap transition-all duration-150",
                active
                  ? "bg-primary text-white shadow-[0_2px_8px_rgba(79,70,229,0.28)]"
                  : "text-muted-foreground hover:bg-black/[0.04] hover:text-foreground"
              )}
            >
              <tab.icon className="h-3.5 w-3.5" />
              {tab.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
