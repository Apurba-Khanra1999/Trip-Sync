"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Bell,
  ChevronDown,
  Compass,
  Home,
  LogOut,
  Map,
  PlusCircle,
  Settings,
  Ticket,
  User,
  CheckCheck,
} from "lucide-react";
import { Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import PusherClient from "pusher-js";
import { toast } from "sonner";
import { signOut } from "@/lib/auth-client";
import { cn } from "@/lib/utils";
import { BrandLogo } from "@/components/brand-logo";
import { UserAvatar } from "@/components/common/user-avatar";
import { NavigationProgress } from "@/components/common/navigation-progress";
import { Button } from "@/components/ui/button";

interface AppShellProps {
  user: {
    id: string;
    name: string;
    email: string;
    image?: string | null;
  };
  children: ReactNode;
}

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: Home, exact: true },
  { href: "/dashboard/trips", label: "My Trips", icon: Map },
  { href: "/dashboard/trips/create", label: "Create Trip", icon: PlusCircle },
  { href: "/dashboard/join-trip", label: "Join Trip", icon: Ticket },
  { href: "/dashboard/notifications", label: "Notifications", icon: Bell },
  { href: "/dashboard/profile", label: "Profile", icon: User },
  { href: "/dashboard/settings", label: "Settings", icon: Settings },
];

export function AppShell({ user, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const notifMenuRef = useRef<HTMLDivElement>(null);

  const { data: profileData } = useQuery<{
    user: {
      id: string;
      name: string;
      email: string;
      image?: string | null;
    };
  }>({
    queryKey: ["profile"],
    queryFn: async () => {
      const res = await fetch("/api/profile");
      if (!res.ok) return { user };
      return res.json();
    },
    placeholderData: { user },
  });

  const activeUser = profileData?.user ?? user;

  const { data: notifData } = useQuery<{
    notifications: Array<{
      id: string;
      title: string;
      body: string;
      linkUrl: string | null;
      isRead: boolean;
      createdAt: string;
    }>;
    unreadCount: number;
  }>({
    queryKey: ["notifications"],
    queryFn: async () => {
      const res = await fetch("/api/notifications");
      if (!res.ok) return { notifications: [], unreadCount: 0 };
      return res.json();
    },
    refetchInterval: 15_000,
    refetchOnWindowFocus: true,
  });

  useEffect(() => {
    const key = process.env.NEXT_PUBLIC_PUSHER_KEY;
    const cluster = process.env.NEXT_PUBLIC_PUSHER_CLUSTER;
    if (!key || !cluster || !activeUser.id) return;

    const pusher = new PusherClient(key, {
      cluster,
      authEndpoint: "/api/pusher/auth",
    });
    const channel = pusher.subscribe(`private-user-${activeUser.id}`);
    channel.bind(
      "notification:new",
      (payload: { title?: string; body?: string }) => {
        queryClient.invalidateQueries({ queryKey: ["notifications"] });
        if (payload?.title) {
          toast.info(payload.title, {
            description: payload.body,
          });
        }
      }
    );

    return () => {
      channel.unbind_all();
      pusher.unsubscribe(`private-user-${activeUser.id}`);
      pusher.disconnect();
    };
  }, [activeUser.id, queryClient]);

  const markRead = useMutation({
    mutationFn: async (id: string) => {
      await fetch(`/api/notifications/${id}`, { method: "PATCH" });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
  });

  const markAllRead = useMutation({
    mutationFn: async () => {
      await fetch("/api/notifications", { method: "PATCH" });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
  });

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        profileMenuRef.current &&
        !profileMenuRef.current.contains(event.target as Node)
      ) {
        setProfileMenuOpen(false);
      }
      if (
        notifMenuRef.current &&
        !notifMenuRef.current.contains(event.target as Node)
      ) {
        setNotifOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  async function handleSignOut() {
    await signOut();
    toast.success("Signed out");
    router.push("/login");
    router.refresh();
  }

  function isActive(href: string, exact?: boolean) {
    if (exact) return pathname === href;
    if (
      href === "/dashboard/trips" &&
      pathname === "/dashboard/trips/create"
    ) {
      return false;
    }
    return pathname === href || pathname.startsWith(href + "/");
  }

  const unreadCount = notifData?.unreadCount ?? 0;

  return (
    <div className="min-h-screen flex bg-background text-foreground">
      <Suspense fallback={null}>
        <NavigationProgress />
      </Suspense>
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 border-r border-black/[0.06] apple-glass z-30">
        <div className="flex h-16 items-center px-5 border-b border-border">
          <BrandLogo href="/dashboard" />
        </div>

        <nav className="flex-1 space-y-1 px-3 py-4 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const active = isActive(item.href, item.exact);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-surface-muted hover:text-foreground"
                )}
              >
                <span className="flex items-center gap-3">
                  <item.icon className="h-4 w-4" />
                  {item.label}
                </span>
                {item.href === "/dashboard/notifications" &&
                  unreadCount > 0 && (
                    <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold text-white">
                      {unreadCount}
                    </span>
                  )}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-border p-3 space-y-2">
          <Link
            href="/dashboard/profile"
            className="flex items-center px-2 py-1.5 rounded-xl hover:bg-surface-muted transition-colors"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <UserAvatar
                name={activeUser.name}
                image={activeUser.image}
                size="sm"
              />
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{activeUser.name}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {activeUser.email}
                </p>
              </div>
            </div>
          </Link>
          <Button
            variant="outline"
            size="sm"
            className="w-full justify-start text-muted-foreground"
            onClick={handleSignOut}
          >
            <LogOut className="h-4 w-4" />
            Sign out
          </Button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col md:pl-64 min-w-0">
        {/* Top Header */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-black/[0.06] apple-glass px-4 sm:px-6">
          <div className="flex items-center gap-2 md:hidden">
            <Compass className="h-6 w-6 text-primary" />
            <span className="font-bold text-base">TripSync</span>
          </div>
          <div className="hidden md:block text-sm text-muted-foreground">
            Plan Together. Travel Together. Split Smarter.
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {/* Notification Dropdown */}
            <div className="relative" ref={notifMenuRef}>
              <Button
                variant="ghost"
                size="icon"
                className="relative h-9 w-9"
                onClick={() => {
                  setNotifOpen((o) => !o);
                  setProfileMenuOpen(false);
                }}
                aria-label="Notifications"
              >
                <Bell className="h-5 w-5" />
                {unreadCount > 0 && (
                  <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold text-white">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
              </Button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-border bg-surface p-3 shadow-xl z-50">
                  <div className="flex items-center justify-between pb-2 border-b border-border">
                    <span className="text-sm font-semibold">Notifications</span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={() => markAllRead.mutate()}
                        className="inline-flex items-center gap-1 text-xs text-primary hover:underline cursor-pointer"
                      >
                        <CheckCheck className="h-3.5 w-3.5" />
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-border">
                    {(notifData?.notifications ?? []).slice(0, 6).map((n) => (
                      <Link
                        key={n.id}
                        href={n.linkUrl || "/dashboard/notifications"}
                        onClick={() => {
                          if (!n.isRead) markRead.mutate(n.id);
                          setNotifOpen(false);
                        }}
                        className={cn(
                          "block py-2.5 px-2 rounded-lg hover:bg-surface-muted transition-colors",
                          !n.isRead && "bg-primary/5"
                        )}
                      >
                        <p className="text-xs font-semibold text-foreground">
                          {n.title}
                        </p>
                        <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5">
                          {n.body}
                        </p>
                      </Link>
                    ))}
                    {(notifData?.notifications ?? []).length === 0 && (
                      <p className="py-6 text-center text-xs text-muted-foreground">
                        You&apos;re all caught up!
                      </p>
                    )}
                  </div>
                  <Link
                    href="/dashboard/notifications"
                    onClick={() => setNotifOpen(false)}
                    className="mt-2 block text-center text-xs font-medium text-primary hover:underline pt-2 border-t border-border"
                  >
                    View all notifications
                  </Link>
                </div>
              )}
            </div>

            {/* Header Profile Picture & Menu */}
            <div className="relative" ref={profileMenuRef}>
              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen((o) => !o);
                  setNotifOpen(false);
                }}
                aria-label="Open profile menu"
                className="flex items-center gap-2 rounded-full border border-border bg-surface py-1 pl-1 pr-2.5 hover:bg-surface-muted transition-colors cursor-pointer"
              >
                <UserAvatar
                  name={activeUser.name}
                  image={activeUser.image}
                  size="sm"
                />
                <span className="hidden sm:inline text-xs font-medium max-w-[120px] truncate">
                  {activeUser.name}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 mt-2 w-60 rounded-2xl border border-border bg-surface p-2 shadow-xl z-50">
                  <div className="px-3 py-2.5 border-b border-border mb-1">
                    <div className="flex items-center gap-2.5">
                      <UserAvatar
                        name={activeUser.name}
                        image={activeUser.image}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold truncate">
                          {activeUser.name}
                        </p>
                        <p className="text-xs text-muted-foreground truncate">
                          {activeUser.email}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-0.5">
                    <Link
                      href="/dashboard/profile"
                      onClick={() => setProfileMenuOpen(false)}
                      className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-foreground hover:bg-surface-muted transition-colors"
                    >
                      <User className="h-4 w-4 text-muted-foreground" />
                      My Profile
                    </Link>
                    <Link
                      href="/dashboard/trips"
                      onClick={() => setProfileMenuOpen(false)}
                      className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-foreground hover:bg-surface-muted transition-colors"
                    >
                      <Map className="h-4 w-4 text-muted-foreground" />
                      My Trips
                    </Link>
                    <Link
                      href="/dashboard/notifications"
                      onClick={() => setProfileMenuOpen(false)}
                      className="flex items-center justify-between rounded-xl px-3 py-2 text-sm text-foreground hover:bg-surface-muted transition-colors"
                    >
                      <span className="flex items-center gap-2.5">
                        <Bell className="h-4 w-4 text-muted-foreground" />
                        Notifications
                      </span>
                      {unreadCount > 0 && (
                        <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold text-white">
                          {unreadCount}
                        </span>
                      )}
                    </Link>
                    <Link
                      href="/dashboard/settings"
                      onClick={() => setProfileMenuOpen(false)}
                      className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-foreground hover:bg-surface-muted transition-colors"
                    >
                      <Settings className="h-4 w-4 text-muted-foreground" />
                      Account Settings
                    </Link>
                  </div>

                  <div className="mt-1 pt-1 border-t border-border">
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        handleSignOut();
                      }}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-danger hover:bg-danger/10 transition-colors cursor-pointer"
                    >
                      <LogOut className="h-4 w-4" />
                      Sign out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 px-4 py-5 sm:px-6 sm:py-6 pb-24 md:pb-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed bottom-0 inset-x-0 z-30 flex md:hidden items-center justify-around border-t border-black/[0.06] apple-glass h-16 px-2 safe-area-pb">
        {[
          { href: "/dashboard", label: "Home", icon: Home, exact: true },
          { href: "/dashboard/trips", label: "Trips", icon: Map },
          { href: "/dashboard/trips/create", label: "New", icon: PlusCircle },
          { href: "/dashboard/join-trip", label: "Join", icon: Ticket },
          { href: "/dashboard/profile", label: "Profile", icon: User },
        ].map((item) => {
          const active = isActive(item.href, item.exact);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex flex-col items-center justify-center gap-0.5 px-3 py-1.5 rounded-xl text-[11px] font-medium transition-colors",
                active ? "text-primary" : "text-muted-foreground"
              )}
            >
              <item.icon className="h-5 w-5" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
